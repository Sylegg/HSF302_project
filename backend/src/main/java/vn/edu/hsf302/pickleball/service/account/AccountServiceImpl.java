package vn.edu.hsf302.pickleball.service.account;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ForgotPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResendOtpRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.VerifyRegistrationRequest;
import vn.edu.hsf302.pickleball.entity.account.Account;
import vn.edu.hsf302.pickleball.entity.account.AccountVerification;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.repository.account.AccountVerificationRepository;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

@Service
public class AccountServiceImpl implements AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountServiceImpl.class);

    private static final String PURPOSE_REGISTRATION = "registration";
    private static final String PURPOSE_PASSWORD_RESET = "password_reset";
    private static final Duration OTP_TTL = Duration.ofMinutes(10);
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int MAX_RESENDS = 5;

    private final AccountRepository accountRepository;
    private final AccountVerificationRepository verificationRepository;
    private final BranchRepository branchRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;
    private final JavaMailSender mailSender;
    private final String mailFrom;
    private final SecureRandom secureRandom = new SecureRandom();

    public AccountServiceImpl(
            AccountRepository accountRepository,
            AccountVerificationRepository verificationRepository,
            BranchRepository branchRepository,
            PasswordEncoder passwordEncoder,
            Environment environment
    ) {
        this(accountRepository, verificationRepository, branchRepository, passwordEncoder, environment, (JavaMailSender) null, "");
    }

    @Autowired
    public AccountServiceImpl(
            AccountRepository accountRepository,
            AccountVerificationRepository verificationRepository,
            BranchRepository branchRepository,
            PasswordEncoder passwordEncoder,
            Environment environment,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.username:}") String mailFrom
    ) {
        this(
                accountRepository,
                verificationRepository,
                branchRepository,
                passwordEncoder,
                environment,
                mailSenderProvider == null ? null : mailSenderProvider.getIfAvailable(),
                mailFrom
        );
    }

    private AccountServiceImpl(
            AccountRepository accountRepository,
            AccountVerificationRepository verificationRepository,
            BranchRepository branchRepository,
            PasswordEncoder passwordEncoder,
            Environment environment,
            JavaMailSender mailSender,
            String mailFrom
    ) {
        this.accountRepository = accountRepository;
        this.verificationRepository = verificationRepository;
        this.branchRepository = branchRepository;
        this.passwordEncoder = passwordEncoder;
        this.environment = environment;
        this.mailSender = mailSender;
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
    }

    @Override
    @Transactional
    public OtpChallengeView registerCustomer(RegisterRequest request) {
        String name = request.name().trim();
        String phone = normalizePhone(request.phone());
        String email = normalizeEmail(request.email());

        Account phoneMatch = accountRepository.findByPhone(phone).orElse(null);
        Account emailMatch = accountRepository.findByEmail(email).orElse(null);

        if (phoneMatch != null && !isPendingRegistration(phoneMatch)) {
            throw ContractException.stateConflict("Phone number is already registered.");
        }
        if (emailMatch != null && !isPendingRegistration(emailMatch)) {
            throw ContractException.stateConflict("Email is already registered.");
        }
        if (phoneMatch != null && emailMatch != null
                && !phoneMatch.getId().equals(emailMatch.getId())) {
            throw ContractException.stateConflict("Phone number and email belong to different accounts.");
        }

        String passwordHash = passwordEncoder.encode(request.password());
        LocalDateTime now = LocalDateTime.now();
        Account account;
        if (phoneMatch != null || emailMatch != null) {
            account = phoneMatch != null ? phoneMatch : emailMatch;
            invalidatePendingRegistrationOtps(account.getId(), now);
            account.replacePendingRegistration(name, phone, email, passwordHash);
            accountRepository.save(account);
        } else {
            account = accountRepository.save(Account.pendingCustomer(name, phone, email, passwordHash));
        }

        LocalDateTime expiresAt = now.plus(OTP_TTL);
        String otp = generateOtp();

        AccountVerification verification = AccountVerification.issue(
                account.getId(),
                email,
                PURPOSE_REGISTRATION,
                hashOtp(otp),
                now,
                expiresAt
        );
        verificationRepository.save(verification);

        sendOtpEmail(email, PURPOSE_REGISTRATION, otp);
        log.info("Issued registration OTP for email={}", email);
        return toChallengeView(email, PURPOSE_REGISTRATION, expiresAt, otp);
    }

    private boolean isPendingRegistration(Account account) {
        return "customer".equals(account.getRole()) && "pending_verification".equals(account.getStatus());
    }

    private void invalidatePendingRegistrationOtps(Long accountId, LocalDateTime now) {
        for (AccountVerification verification : verificationRepository
                .findByAccountIdAndPurposeAndConsumedAtIsNull(accountId, PURPOSE_REGISTRATION)) {
            verification.markConsumed(now);
            verificationRepository.save(verification);
        }
    }

    @Override
    @Transactional(noRollbackFor = ContractException.class)
    public AccountView verifyRegistration(VerifyRegistrationRequest request) {
        String email = normalizeEmail(request.email());
        LocalDateTime now = LocalDateTime.now();

        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, PURPOSE_REGISTRATION)
                .orElseThrow(() -> ContractException.validation("No active registration OTP found."));

        validateAndConsumeOtp(verification, request.otp(), now);

        Account account = accountRepository.findByEmail(email)
                .orElseThrow(ContractException::notFound);

        if (!"pending_verification".equals(account.getStatus())) {
            throw ContractException.stateConflict("Account is not awaiting verification.");
        }

        account.activate(now);
        return toView(accountRepository.save(account));
    }

    @Override
    @Transactional
    public OtpChallengeView resendOtp(ResendOtpRequest request) {
        String email = normalizeEmail(request.email());
        String purpose = request.purpose().trim().toLowerCase(Locale.ROOT);
        if (!PURPOSE_REGISTRATION.equals(purpose) && !PURPOSE_PASSWORD_RESET.equals(purpose)) {
            throw ContractException.validation("Unsupported OTP purpose.");
        }

        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, purpose)
                .orElseThrow(() -> ContractException.validation("No OTP request found for this email."));

        if (verification.getConsumedAt() != null) {
            throw ContractException.stateConflict("OTP has already been used.");
        }
        if (verification.getResendCount() >= MAX_RESENDS) {
            throw ContractException.stateConflict("OTP resend limit reached.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (verification.getLastSentAt() != null
                && Duration.between(verification.getLastSentAt(), now).compareTo(RESEND_COOLDOWN) < 0) {
            throw ContractException.stateConflict("Please wait before requesting another OTP.");
        }

        LocalDateTime expiresAt = now.plus(OTP_TTL);
        String otp = generateOtp();
        verification.refreshOtp(hashOtp(otp), now, expiresAt);
        verificationRepository.save(verification);

        sendOtpEmail(email, purpose, otp);
        log.info("Resent {} OTP for email={}", purpose, email);
        return toChallengeView(email, purpose, expiresAt, otp);
    }

    @Override
    @Transactional
    public OtpChallengeView requestPasswordReset(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        Account account = accountRepository.findByEmail(email)
                .orElseThrow(ContractException::notFound);

        if (!account.isActive()) {
            throw ContractException.stateConflict("Only active accounts can reset password.");
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = now.plus(OTP_TTL);
        String otp = generateOtp();

        AccountVerification verification = AccountVerification.issue(
                account.getId(),
                email,
                PURPOSE_PASSWORD_RESET,
                hashOtp(otp),
                now,
                expiresAt
        );
        verificationRepository.save(verification);

        sendOtpEmail(email, PURPOSE_PASSWORD_RESET, otp);
        log.info("Issued password reset OTP for email={}", email);
        return toChallengeView(email, PURPOSE_PASSWORD_RESET, expiresAt, otp);
    }

    @Override
    @Transactional(noRollbackFor = ContractException.class)
    public void resetPassword(ResetPasswordRequest request) {
        String email = normalizeEmail(request.email());
        LocalDateTime now = LocalDateTime.now();

        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, PURPOSE_PASSWORD_RESET)
                .orElseThrow(() -> ContractException.validation("No active password reset OTP found."));

        validateAndConsumeOtp(verification, request.otp(), now);

        Account account = accountRepository.findById(verification.getAccountId())
                .orElseThrow(ContractException::notFound);

        if (!account.isActive()) {
            throw ContractException.stateConflict("Only active accounts can reset password.");
        }

        account.changePassword(passwordEncoder.encode(request.newPassword()));
        accountRepository.save(account);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountView> listManagedAccounts() {
        return accountRepository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
                .map(this::toView)
                .toList();
    }

    @Override
    @Transactional
    public AccountView createStaff(CreateStaffRequest request) {
        String name = request.name().trim();
        String phone = normalizePhone(request.phone());
        String email = request.email() == null || request.email().isBlank()
                ? null
                : normalizeEmail(request.email());

        if (!branchRepository.existsById(request.branchId())) {
            throw ContractException.notFound();
        }
        if (accountRepository.existsByPhone(phone)) {
            throw ContractException.stateConflict("Phone number is already registered.");
        }
        if (email != null && accountRepository.existsByEmail(email)) {
            throw ContractException.stateConflict("Email is already registered.");
        }

        Account staff = Account.staff(
                name,
                phone,
                email,
                passwordEncoder.encode(request.password()),
                request.branchId()
        );
        return toView(accountRepository.save(staff));
    }

    @Override
    @Transactional
    public AccountView lockAccount(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(ContractException::notFound);

        if ("admin".equals(account.getRole())) {
            throw ContractException.stateConflict("Admin accounts cannot be locked.");
        }
        if ("pending_verification".equals(account.getStatus())) {
            throw ContractException.stateConflict("Unverified accounts cannot be locked.");
        }
        account.lock();
        return toView(accountRepository.save(account));
    }

    @Override
    @Transactional
    public AccountView unlockAccount(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(ContractException::notFound);

        if ("admin".equals(account.getRole())) {
            throw ContractException.stateConflict("Admin accounts cannot be modified here.");
        }
        if ("customer".equals(account.getRole()) && account.getEmailVerifiedAt() == null) {
            throw ContractException.stateConflict("Customer must verify email before unlocking.");
        }
        account.unlock();
        return toView(accountRepository.save(account));
    }

    private void sendOtpEmail(String recipientEmail, String purpose, String otp) {
        if (mailSender == null || mailFrom.isEmpty()) {
            log.info("SMTP not configured (MAIL_USERNAME empty); skipping email delivery for {}", recipientEmail);
            return;
        }
        String subject = PURPOSE_REGISTRATION.equals(purpose)
                ? "[CourtLine] Mã xác minh đăng ký tài khoản"
                : "[CourtLine] Mã OTP đặt lại mật khẩu";
        String body = "Xin chào,\n\n"
                + "Mã OTP xác thực của bạn là: " + otp + "\n"
                + "Mã có hiệu lực trong 10 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\n"
                + "CourtLine Pickleball";
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(recipientEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Sent {} OTP email via Google SMTP to {}", purpose, recipientEmail);
        } catch (MailException ex) {
            log.error("Failed to send {} OTP email to {}: {}", purpose, recipientEmail, ex.getMessage());
            if (!environment.acceptsProfiles(Profiles.of("dev", "test"))) {
                throw ContractException.validation("Không thể gửi email OTP lúc này. Vui lòng thử lại sau.");
            }
        }
    }

    private void validateAndConsumeOtp(AccountVerification verification, String rawOtp, LocalDateTime now) {
        if (verification.getConsumedAt() != null) {
            throw ContractException.stateConflict("OTP has already been used.");
        }
        if (verification.getFailedAttempts() >= MAX_FAILED_ATTEMPTS) {
            throw ContractException.stateConflict("OTP has exceeded maximum failed attempts.");
        }
        if (now.isBefore(verification.getIssuedAt()) || !now.isBefore(verification.getExpiresAt())) {
            throw ContractException.validation("OTP has expired.");
        }

        byte[] candidateHash = hashOtp(rawOtp.trim());
        if (!MessageDigest.isEqual(verification.getOtpVerifier(), candidateHash)) {
            verification.recordFailedAttempt();
            verificationRepository.save(verification);
            throw ContractException.validation("Invalid OTP.");
        }

        verification.markConsumed(now);
        verificationRepository.save(verification);
    }

    private OtpChallengeView toChallengeView(
            String email,
            String purpose,
            LocalDateTime expiresAt,
            String otp
    ) {
        boolean exposeOtp = environment.acceptsProfiles(Profiles.of("dev", "test"));
        return new OtpChallengeView(
                email,
                purpose,
                expiresAt,
                (int) RESEND_COOLDOWN.toSeconds(),
                exposeOtp ? otp : null
        );
    }

    private AccountView toView(Account account) {
        return new AccountView(
                account.getId(),
                account.getDisplayName(),
                account.getRole(),
                account.getStaffBranchId(),
                account.getPhone(),
                account.getEmail(),
                account.getStatus(),
                account.getEmailVerifiedAt()
        );
    }

    private String generateOtp() {
        return String.format("%06d", secureRandom.nextInt(1_000_000));
    }

    private byte[] hashOtp(String otp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return digest.digest(otp.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String normalizePhone(String phone) {
        String normalized = phone.trim().replaceAll("\\s+", "");
        if (normalized.isEmpty()) {
            throw ContractException.validation("Phone number must not be blank.");
        }
        return normalized;
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}