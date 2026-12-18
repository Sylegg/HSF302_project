package vn.edu.hsf302.pickleball.service.account;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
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
    private static final Duration OTP_TTL = Duration.ofSeconds(60);
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(30);
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int MAX_RESENDS = 5;
    private static final int MAX_SERVICE_PASSWORD_LENGTH = 72;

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

    AccountServiceImpl(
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
        String name = normalizeName(request.name());
        String phone = normalizePhone(request.phone());
        String email = normalizeEmail(request.email());
        validatePassword(request.password());

        Account phoneMatch = accountRepository.findByPhone(phone).orElse(null);
        Account emailMatch = accountRepository.findByEmail(email).orElse(null);

        if (phoneMatch != null && !isPendingRegistration(phoneMatch)) {
            throw ContractException.stateConflict("Số điện thoại đã được đăng ký.");
        }
        if (emailMatch != null && !isPendingRegistration(emailMatch)) {
            throw ContractException.stateConflict("Email đã được đăng ký.");
        }
        if (phoneMatch != null && emailMatch != null
                && !phoneMatch.getId().equals(emailMatch.getId())) {
            throw ContractException.stateConflict("Số điện thoại và email thuộc về hai tài khoản khác nhau.");
        }

        String passwordHash = passwordEncoder.encode(request.password());
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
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
        verificationRepository.flush();

        sendOtpEmail(email, PURPOSE_REGISTRATION, otp, name);
        log.info("Issued registration OTP for email={}", email);
        return toChallengeView(email, PURPOSE_REGISTRATION, expiresAt, otp);
    }

    @Override
    @Transactional
    public AccountView provisionCoach(long coachId, RegisterRequest request) {
        if (accountRepository.activeCoach(coachId) != 1) throw ContractException.notFound();
        String name = normalizeName(request.name());
        String phone = normalizePhone(request.phone());
        String email = normalizeEmail(request.email());
        validatePassword(request.password());
        if (accountRepository.findByPhone(phone).isPresent()) {
            throw ContractException.stateConflict("Số điện thoại đã được đăng ký.");
        }
        if (accountRepository.findByEmail(email).isPresent()) {
            throw ContractException.stateConflict("Email đã được đăng ký.");
        }
        var coach = Account.coach(name, phone, email, passwordEncoder.encode(request.password()), coachId);
        try {
            accountRepository.saveAndFlush(coach);
        } catch (org.springframework.dao.DataIntegrityViolationException collision) {
            throw ContractException.stateConflict("HLV hoặc thông tin đăng nhập đã được liên kết.");
        }
        return toView(coach);
    }

    @Override
    @Transactional
    public void reissueCoachPassword(long coachId) {
        var account = accountRepository.findByCoachId(coachId)
                .filter(a -> "coach".equals(a.getRole()) && (a.isActive() || "pending_verification".equals(a.getStatus())))
                .filter(a -> accountRepository.activeCoach(coachId) == 1)
                .orElseThrow(() -> ContractException.stateConflict("Không thể cấp lại mật khẩu cho HLV này."));
        String temporary = temporaryPassword();
        account.requireCoachActivation(passwordEncoder.encode(temporary));
        inviteCoach(account, temporary);
    }

    private String temporaryPassword() {
        return String.format(Locale.ROOT, "%08d", secureRandom.nextInt(100_000_000));
    }

    private void inviteCoach(Account account, String temporary) {
        String email = normalizeEmail(account.getEmail());
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
        for (String purpose : List.of(PURPOSE_REGISTRATION, PURPOSE_PASSWORD_RESET)) {
            for (var old : verificationRepository.findByAccountIdAndPurposeAndConsumedAtIsNull(account.getId(), purpose)) {
                if (!now.isBefore(old.getIssuedAt()) && now.isBefore(old.getExpiresAt())) old.markConsumed(now);
            }
        }
        verificationRepository.saveAndFlush(AccountVerification.coachInvitation(account.getId(), email, now));
        String html = """
                <div style="font:16px/1.6 Arial;color:#17352C">
                <h2>Đăng nhập CourtLine dành cho huấn luyện viên</h2>
                <p>Email đăng nhập <strong>%s</strong></p>
                <p>Mật khẩu tạm CourtLine gồm 8 chữ số, có hiệu lực 24 giờ.</p>
                <p style="font: bold 18px monospace;background:#E6F4EE;padding:16px">%s</p>
                <p>Đăng nhập CourtLine bằng mật khẩu trên. Sau đó, kiểm tra email để lấy mã OTP
                và đặt mật khẩu mới. Không chia sẻ mật khẩu hoặc mã OTP với bất kỳ ai.</p>
                <p>Nếu bạn không yêu cầu cấp tài khoản, hãy liên hệ quản trị viên.</p></div>
                """.formatted(HtmlUtils.htmlEscape(email), temporary);
        sendMail(email, "Mật khẩu tạm cho tài khoản HLV CourtLine", html, true);
    }

    private boolean isPendingRegistration(Account account) {
        return "customer".equals(account.getRole()) && "pending_verification".equals(account.getStatus());
    }

    private void invalidatePendingRegistrationOtps(Long accountId, LocalDateTime now) {
        for (AccountVerification verification : verificationRepository
                .findByAccountIdAndPurposeAndConsumedAtIsNull(accountId, PURPOSE_REGISTRATION)) {
            if (!now.isBefore(verification.getIssuedAt()) && now.isBefore(verification.getExpiresAt())) {
                verification.markConsumed(now);
                verificationRepository.save(verification);
            }
        }
    }

    @Override
    @Transactional(noRollbackFor = ContractException.class)
    public AccountView verifyRegistration(VerifyRegistrationRequest request) {
        String email = normalizeEmail(request.email());
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);

        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, PURPOSE_REGISTRATION)
                .orElseThrow(() -> ContractException.validation("Không tìm thấy mã OTP đăng ký còn hiệu lực."));

        Account account = pendingAccountForOtp(email, verification);
        validateAndConsumeOtp(verification, request.otp(), now);

        account.activate(now);
        return toView(accountRepository.save(account));
    }

    private Account pendingAccountForOtp(String email, AccountVerification verification) {
        return accountRepository.findByEmail(email)
                .filter(this::isPendingRegistration)
                .filter(account -> Objects.equals(account.getId(), verification.getAccountId()))
                .orElseThrow(() -> ContractException.validation("Không tìm thấy yêu cầu OTP đăng ký cho email này."));
    }

    private Account lockedCoach(CoachActivation activation) {
        return accountRepository.findByIdForUpdate(activation.accountId())
                .filter(a -> "coach".equals(a.getRole()) && "pending_verification".equals(a.getStatus()))
                .filter(a -> Objects.equals(a.getEmail(), activation.email()) && a.getCoachId() != null
                        && accountRepository.activeCoach(a.getCoachId()) == 1
                        && MessageDigest.isEqual(activation.fingerprint(), AccountPrincipal.fingerprint(a.getPasswordHash())))
                .orElseThrow(() -> ContractException.stateConflict("Vui lòng đăng nhập lại bằng mật khẩu tạm mới nhất."));
    }

    @Override
    @Transactional
    public OtpChallengeView resendCoachOtp(CoachActivation activation) {
        return resend(activation.email(), PURPOSE_REGISTRATION, lockedCoach(activation));
    }

    @Override
    @Transactional(noRollbackFor = ContractException.class)
    public void completeCoachActivation(CoachActivation activation, ResetPasswordRequest request) {
        var coach = lockedCoach(activation);
        validatePassword(request.newPassword());
        if (!activation.email().equals(request.email())) throw ContractException.forbidden("Email không khớp.");
        if (passwordEncoder.matches(request.newPassword(), coach.getPasswordHash())) {
            throw ContractException.validation("Mật khẩu mới phải khác mật khẩu tạm.");
        }
        var verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(activation.email(), PURPOSE_REGISTRATION)
                .filter(v -> Objects.equals(v.getAccountId(), coach.getId()) && v.getLastSentAt() != null)
                .orElseThrow(() -> ContractException.stateConflict("Vui lòng đăng nhập lại để nhận mã OTP."));
        var now = LocalDateTime.now();
        checkInvitation(verification, now);
        validateAndConsumeOtp(verification, request.otp(), now);
        coach.changePassword(passwordEncoder.encode(request.newPassword()));
        coach.activate(now);
    }

    private void checkInvitation(AccountVerification verification, LocalDateTime now) {
        if (!now.isBefore(verification.getIssuedAt().plusHours(24))) {
            throw ContractException.stateConflict("Mật khẩu tạm đã hết hạn. Hãy liên hệ quản trị viên để cấp lại.");
        }
    }

    @Override
    @Transactional
    public OtpChallengeView sendLoginOtp(long accountId, String email, String verifiedPasswordHash) {
        var account = accountRepository.findByIdForUpdate(accountId)
                .filter(a -> Objects.equals(a.getEmail(), email) && Objects.equals(a.getPasswordHash(), verifiedPasswordHash))
                .filter(a -> isPendingRegistration(a) || ("coach".equals(a.getRole())
                        && "pending_verification".equals(a.getStatus()) && a.getCoachId() != null
                        && accountRepository.activeCoach(a.getCoachId()) == 1))
                .orElseThrow(() -> new BadCredentialsException("Invalid credentials"));
        return resend(email, PURPOSE_REGISTRATION, account);
    }

    @Override
    @Transactional
    public OtpChallengeView resendOtp(ResendOtpRequest request) {
        String email = normalizeEmail(request.email());
        String purpose = request.purpose().trim().toLowerCase(Locale.ROOT);
        if (!PURPOSE_REGISTRATION.equals(purpose) && !PURPOSE_PASSWORD_RESET.equals(purpose)) {
            throw ContractException.validation("Mục đích gửi mã OTP không hợp lệ.");
        }

        return resend(email, purpose, null);
    }

    private OtpChallengeView resend(String email, String purpose, Account loginAccount) {
        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, purpose)
                .orElseThrow(() -> ContractException.validation("Không tìm thấy yêu cầu OTP cho email này."));
        Account account = loginAccount != null ? loginAccount : PURPOSE_REGISTRATION.equals(purpose)
                ? pendingAccountForOtp(email, verification)
                : accountRepository.findById(verification.getAccountId()).orElse(null);

        if (loginAccount != null && !Objects.equals(verification.getAccountId(), loginAccount.getId())) {
            throw new BadCredentialsException("Invalid credentials");
        }
        if (verification.getConsumedAt() != null) {
            throw ContractException.stateConflict("Mã OTP đã được sử dụng.");
        }
        LocalDateTime now = LocalDateTime.now();
        boolean coachActivation = loginAccount != null && "coach".equals(loginAccount.getRole());
        if (coachActivation) checkInvitation(verification, now);
        if (loginAccount != null && verification.getLastSentAt() != null) {
            long millis = Duration.between(now, verification.getLastSentAt().plus(RESEND_COOLDOWN)).toMillis();
            if (millis > 0 && now.isBefore(verification.getExpiresAt())) {
                return new OtpChallengeView(email, purpose, verification.getExpiresAt(), (int) ((millis + 999) / 1000), null);
            }
        }
        if (verification.getResendCount() >= MAX_RESENDS) {
            throw ContractException.stateConflict("Đã hết lượt gửi lại OTP. Vui lòng liên hệ quản trị viên.");
        }

        if (verification.getLastSentAt() != null
                && Duration.between(verification.getLastSentAt(), now).compareTo(RESEND_COOLDOWN) < 0) {
            throw ContractException.stateConflict("Vui lòng đợi hết thời gian đếm ngược trước khi gửi mã mới.");
        }

        LocalDateTime expiresAt = now.plus(OTP_TTL);
        String otp = generateOtp();
        if (coachActivation) {
            var deadline = verification.getIssuedAt().plusHours(24);
            if (expiresAt.isAfter(deadline)) expiresAt = deadline;
            verification.sendCoachOtp(hashOtp(otp), now, expiresAt);
        } else {
            verification.refreshOtp(hashOtp(otp), now, expiresAt);
        }
        verificationRepository.save(verification);

        if (PURPOSE_REGISTRATION.equals(purpose)) {
            return sendRegistrationOtp(account, email, otp, expiresAt);
        }
        sendOtpEmail(email, purpose, otp, account == null ? null : account.getDisplayName());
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
            throw ContractException.stateConflict("Chỉ tài khoản đang hoạt động mới được đặt lại mật khẩu.");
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

        sendOtpEmail(email, PURPOSE_PASSWORD_RESET, otp, account.getDisplayName());
        log.info("Issued password reset OTP for email={}", email);
        return toChallengeView(email, PURPOSE_PASSWORD_RESET, expiresAt, otp);
    }

    @Override
    @Transactional(noRollbackFor = ContractException.class)
    public void resetPassword(ResetPasswordRequest request) {
        validatePassword(request.newPassword());
        String email = normalizeEmail(request.email());
        LocalDateTime now = LocalDateTime.now();

        AccountVerification verification = verificationRepository
                .findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, PURPOSE_PASSWORD_RESET)
                .orElseThrow(() -> ContractException.validation("Không tìm thấy mã OTP đặt lại mật khẩu còn hiệu lực."));

        validateAndConsumeOtp(verification, request.otp(), now);

        Account account = accountRepository.findById(verification.getAccountId())
                .orElseThrow(ContractException::notFound);

        if (!account.isActive()) {
            throw ContractException.stateConflict("Chỉ tài khoản đang hoạt động mới được đặt lại mật khẩu.");
        }

        account.changePassword(passwordEncoder.encode(request.newPassword()));
        accountRepository.save(account);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountView> listManagedAccounts() {
        var stats = new java.util.HashMap<Long, AccountRepository.CustomerStats>();
        accountRepository.customerStats().forEach(row -> stats.put(row.getAccountId(), row));
        return accountRepository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
                .map(account -> toView(account, stats.get(account.getId())))
                .toList();
    }

    @Override
    @Transactional
    public AccountView createStaff(CreateStaffRequest request) {
        String name = normalizeName(request.name());
        String phone = normalizePhone(request.phone());
        String email = normalizeEmail(request.email());
        validatePassword(request.password());

        requireActiveBranch(request.branchId());
        if (accountRepository.existsByPhone(phone)) {
            throw ContractException.stateConflict("Số điện thoại đã được đăng ký.");
        }
        if (accountRepository.existsByEmail(email)) {
            throw ContractException.stateConflict("Email đã được đăng ký.");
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
    public AccountView assignStaffBranch(Long accountId, Long branchId) {
        requireActiveBranch(branchId);
        Account account = accountRepository.findByIdForUpdate(accountId)
                .orElseThrow(ContractException::notFound);
        if (!"staff".equals(account.getRole())) {
            throw ContractException.validation("Chỉ có thể phân công chi nhánh cho tài khoản Staff.");
        }
        account.assignBranch(branchId);
        return toView(account);
    }

    private void requireActiveBranch(Long branchId) {
        var branch = branchRepository.findForAssignment(branchId).orElseThrow(ContractException::notFound);
        if (!"active".equals(branch.getStatus())) {
            throw ContractException.validation("Chỉ có thể phân công Staff vào chi nhánh đang hoạt động.");
        }
    }

    @Override
    @Transactional
    public AccountView lockAccount(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(ContractException::notFound);

        if ("admin".equals(account.getRole())) {
            throw ContractException.stateConflict("Không thể khóa tài khoản Admin, bao gồm cả tài khoản đang đăng nhập.");
        }
        if ("pending_verification".equals(account.getStatus())) {
            throw ContractException.stateConflict("Không thể khóa tài khoản Customer chưa xác minh OTP.");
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
            throw ContractException.stateConflict("Không thể thay đổi trạng thái tài khoản Admin tại đây.");
        }
        if ("customer".equals(account.getRole())
                && ("pending_verification".equals(account.getStatus()) || account.getEmailVerifiedAt() == null)) {
            throw ContractException.stateConflict("Customer phải xác minh email trước khi mở khóa.");
        }
        account.unlock();
        return toView(accountRepository.save(account));
    }

    private OtpChallengeView sendRegistrationOtp(Account account, String email, String otp, LocalDateTime expiresAt) {
        sendOtpEmail(email, PURPOSE_REGISTRATION, otp, account.getDisplayName(), true);
        return new OtpChallengeView(email, PURPOSE_REGISTRATION, expiresAt, (int) RESEND_COOLDOWN.toSeconds(), null);
    }

    private void sendOtpEmail(String recipientEmail, String purpose, String otp, String displayName) {
        sendOtpEmail(recipientEmail, purpose, otp, displayName, false);
    }

    private void sendOtpEmail(String recipientEmail, String purpose, String otp, String displayName, boolean requireDelivery) {
        String subject = PURPOSE_REGISTRATION.equals(purpose)
                ? "[CourtLine Pickleball] Mã xác minh tài khoản của bạn"
                : "[CourtLine Pickleball] Mã OTP đặt lại mật khẩu";
        String greetingName = displayName == null || displayName.isBlank()
                ? "Quý khách" : HtmlUtils.htmlEscape(displayName.trim());
        String purposeDescription = PURPOSE_REGISTRATION.equals(purpose)
                ? "để xác minh đăng ký tài khoản CourtLine Pickleball"
                : "để đặt lại mật khẩu tài khoản CourtLine Pickleball";
        String html = """
                <!doctype html>
                <html lang="vi">
                <body style="margin:0;padding:24px 12px;background:#F8FAFC;font-family:Arial,Helvetica,sans-serif;color:#17352C;">
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
                    <tr><td style="padding:24px 28px;background:#0B4F3A;color:#ffffff;">
                      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#C6F135;">CourtLine</div>
                      <div style="margin-top:5px;font-size:23px;font-weight:700;">CourtLine Pickleball</div>
                    </td></tr>
                    <tr><td style="padding:28px;">
                      <p style="margin:0 0 12px;font-size:16px;">Xin chào %s,</p>
                      <p style="margin:0 0 22px;line-height:1.6;color:#475569;">Bạn đã yêu cầu mã OTP %s. Nhập mã dưới đây để tiếp tục:</p>
                      <div style="padding:20px 12px;text-align:center;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">
                        <span style="display:inline-block;font-family:Consolas,'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#0B4F3A;">%s</span>
                      </div>
                      <p style="margin:20px 0 0;padding:13px 15px;border-left:4px solid #C6F135;background:#F7FBE8;line-height:1.55;font-size:14px;color:#254238;">
                        <strong>Mã OTP có hiệu lực trong 1 phút (60 giây). Vui lòng không chia sẻ mã này cho bất kỳ ai.</strong>
                      </p>
                      <p style="margin:24px 0 0;line-height:1.6;color:#475569;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.<br>Trân trọng,<br><strong>Đội ngũ CourtLine Pickleball.</strong></p>
                    </td></tr>
                  </table>
                </body>
                </html>
                """.formatted(greetingName, purposeDescription, otp);
        sendMail(recipientEmail, subject, html, requireDelivery);
    }

    private void sendMail(String recipientEmail, String subject, String html, boolean requireDelivery) {
        if (mailSender == null || mailFrom.isEmpty()) {
            if (requireDelivery) throw ContractException.validation("Chưa cấu hình SMTP. Vui lòng liên hệ quản trị viên.");
            return;
        }
        try {
            var message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(mailFrom, "CourtLine Pickleball");
            helper.setTo(recipientEmail);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
        } catch (MailException | MessagingException | java.io.UnsupportedEncodingException ex) {
            log.error("Mail delivery failed ({})", ex.getClass().getSimpleName());
            if (requireDelivery || !environment.acceptsProfiles(Profiles.of("dev", "test"))) {
                throw ContractException.validation("Không thể gửi email lúc này. Vui lòng thử lại sau.");
            }
        }
    }

    private void validateAndConsumeOtp(AccountVerification verification, String rawOtp, LocalDateTime now) {
        if (verification.getConsumedAt() != null) {
            throw ContractException.stateConflict("Mã OTP đã được sử dụng.");
        }
        if (verification.getFailedAttempts() >= MAX_FAILED_ATTEMPTS) {
            throw ContractException.stateConflict("Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng gửi mã mới.");
        }
        if (now.isBefore(verification.getIssuedAt()) || !now.isBefore(verification.getExpiresAt())) {
            throw ContractException.validation("Mã OTP đã hết hạn. Vui lòng gửi mã mới.");
        }

        byte[] candidateHash = hashOtp(rawOtp.trim());
        if (!MessageDigest.isEqual(verification.getOtpVerifier(), candidateHash)) {
            verification.recordFailedAttempt();
            verificationRepository.save(verification);
            int remainingAttempts = MAX_FAILED_ATTEMPTS - verification.getFailedAttempts();
            throw ContractException.validation(remainingAttempts > 0
                    ? "Mã OTP không chính xác. Bạn còn " + remainingAttempts + " lần nhập."
                    : "Mã OTP không chính xác và bạn đã hết lượt nhập. Vui lòng gửi mã mới.");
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
        return toView(account, null);
    }

    private AccountView toView(Account account, AccountRepository.CustomerStats stats) {
        return new AccountView(
                account.getId(),
                account.getDisplayName(),
                account.getRole(),
                account.getStaffBranchId(),
                account.getPhone(),
                account.getEmail(),
                account.getStatus(),
                account.getEmailVerifiedAt(),
                stats == null ? null : stats.getPoints(),
                stats == null ? null : stats.getBookings()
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
        String normalized = phone == null ? "" : phone.trim().replaceAll("\\s+", "");
        if (!normalized.matches("(?:0\\d{9}|\\+[1-9]\\d{1,14})")) {
            throw ContractException.validation("Số điện thoại phải là số Việt Nam hợp lệ hoặc số E.164.");
        }
        return normalized;
    }

    private String normalizeEmail(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 150 || !normalized.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw ContractException.validation("Email không đúng định dạng hoặc vượt quá 150 ký tự.");
        }
        return normalized;
    }

    private String normalizeName(String name) {
        String normalized = name == null ? "" : name.trim();
        if (normalized.length() < 2 || normalized.length() > 100) {
            throw ContractException.validation("Họ và tên phải dài từ 2 đến 100 ký tự.");
        }
        return normalized;
    }

    private void validatePassword(String password) {
        if (password == null || password.length() < 8 || password.length() > MAX_SERVICE_PASSWORD_LENGTH
                || password.isBlank() || !password.matches("(?s)(?=.*\\p{L})(?=.*\\d).*")) {
            throw ContractException.validation(
                    "Mật khẩu phải dài từ 8 đến 72 ký tự và có ít nhất một chữ cái cùng một chữ số."
            );
        }
    }
}
