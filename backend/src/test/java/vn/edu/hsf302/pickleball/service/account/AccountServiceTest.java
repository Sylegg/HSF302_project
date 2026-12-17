package vn.edu.hsf302.pickleball.service.account;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Properties;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Sort;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ForgotPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CoachInviteRequest;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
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

class AccountServiceTest {

    private AccountRepository accountRepository;
    private AccountVerificationRepository verificationRepository;
    private BranchRepository branchRepository;
    private PasswordEncoder passwordEncoder;
    private AccountServiceImpl service;

    @BeforeEach
    void setUp() {
        accountRepository = mock(AccountRepository.class);
        verificationRepository = mock(AccountVerificationRepository.class);
        branchRepository = mock(BranchRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        service = new AccountServiceImpl(
                accountRepository,
                verificationRepository,
                branchRepository,
                passwordEncoder,
                env
        );
    }

    @Test
    void registerAndVerifyCustomerActivatesAccount() {
        AtomicReference<Account> savedAccount = new AtomicReference<>();
        AtomicReference<AccountVerification> savedVerification = new AtomicReference<>();

        when(accountRepository.findByPhone("0901234567")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("tu@example.com")).thenReturn(Optional.empty());
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account a = inv.getArgument(0);
            if (a.getId() == null) {
                ReflectionTestUtils.setField(a, "id", 10L);
            }
            savedAccount.set(a);
            return a;
        });
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> {
            AccountVerification v = inv.getArgument(0);
            savedVerification.set(v);
            return v;
        });

        OtpChallengeView challenge = service.registerCustomer(
                new RegisterRequest("Nguyễn Minh Tú", "0901234567", "Tu@Example.com", "Secret123")
        );
        assertTrue(challenge.expiresAt().isAfter(LocalDateTime.now().plusSeconds(59)));
        assertTrue(challenge.expiresAt().isBefore(LocalDateTime.now().plusSeconds(61)));
        assertNotNull(challenge.devOtp());
        assertEquals("pending_verification", savedAccount.get().getStatus());

        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "tu@example.com", "registration"
        )).thenAnswer(inv -> Optional.ofNullable(savedVerification.get()));
        when(accountRepository.findByEmail("tu@example.com"))
                .thenAnswer(inv -> Optional.ofNullable(savedAccount.get()));

        AccountView verified = service.verifyRegistration(
                new VerifyRegistrationRequest("tu@example.com", challenge.devOtp())
        );
        assertEquals("Nguyễn Minh Tú", verified.name());
        assertEquals("active", verified.status());
        assertNotNull(verified.emailVerifiedAt());
    }

    @Test
    void verifyWithWrongOtpIncrementsFailedAttemptsAndThrows() {
        Account account = Account.pendingCustomer("0909998888", "fail@example.com", "hash");
        ReflectionTestUtils.setField(account, "id", 11L);
        AtomicReference<AccountVerification> savedVerification = new AtomicReference<>();

        when(accountRepository.findByPhone("0909998888")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("fail@example.com")).thenReturn(Optional.empty());
        when(accountRepository.save(any(Account.class))).thenReturn(account);
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> {
            AccountVerification v = inv.getArgument(0);
            savedVerification.set(v);
            return v;
        });

        OtpChallengeView challenge = service.registerCustomer(
                new RegisterRequest("Nguyễn Minh Tú", "0909998888", "fail@example.com", "Secret123")
        );
        String wrongOtp = "000000".equals(challenge.devOtp()) ? "111111" : "000000";
        when(accountRepository.findByEmail("fail@example.com")).thenReturn(Optional.of(account));

        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "fail@example.com", "registration"
        )).thenAnswer(inv -> Optional.ofNullable(savedVerification.get()));

        ContractException ex = null;
        for (int attempt = 1; attempt <= 5; attempt++) {
            ex = assertThrows(ContractException.class, () ->
                    service.verifyRegistration(new VerifyRegistrationRequest("fail@example.com", wrongOtp))
            );
            assertEquals(attempt, savedVerification.get().getFailedAttempts());
            if (attempt == 1) assertTrue(ex.getMessage().contains("còn 4 lần"));
        }
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ContractException.class, () ->
                service.verifyRegistration(new VerifyRegistrationRequest("fail@example.com", wrongOtp))
        ).status());
        assertEquals(5, savedVerification.get().getFailedAttempts());
    }

    @Test
    void registrationServiceRejectsPasswordWithoutLettersAndDigits() {
        ContractException ex = assertThrows(ContractException.class, () -> service.registerCustomer(
                new RegisterRequest("New User", "0901000000", "new@example.com", "onlyletters")
        ));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
        assertTrue(ex.getMessage().contains("chữ cái"));
    }

    @Test
    void registrationOtpExpiresAfterSixtySeconds() {
        LocalDateTime now = LocalDateTime.now();
        AccountVerification expired = AccountVerification.issue(
                75L, "expired@example.com", "registration", new byte[32],
                now.minusSeconds(61), now.minusSeconds(1)
        );
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "expired@example.com", "registration"
        )).thenReturn(Optional.of(expired));
        stubPendingOtpAccount("expired@example.com", 75L);

        ContractException error = assertThrows(ContractException.class, () ->
                service.verifyRegistration(new VerifyRegistrationRequest("expired@example.com", "123456"))
        );
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, error.status());
        assertTrue(error.getMessage().contains("hết hạn"));
    }

    private CoachInviteRequest coachRequest() {
        when(accountRepository.activeCoach(7L)).thenReturn(1);
        when(accountRepository.saveAndFlush(any(Account.class))).thenAnswer(inv -> {
            Account account = inv.getArgument(0);
            ReflectionTestUtils.setField(account, "id", 73L);
            when(accountRepository.findByIdForUpdate(73L)).thenReturn(Optional.of(account));
            when(accountRepository.findByCoachId(7L)).thenReturn(Optional.of(account));
            when(accountRepository.findByEmail(account.getEmail())).thenReturn(Optional.of(account));
            return account;
        });
        return new CoachInviteRequest("Minh An", "0901234567", "coach@example.com");
    }

    private AccountServiceImpl coachService(JavaMailSender sender) {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        return new AccountServiceImpl(accountRepository, verificationRepository, branchRepository,
                passwordEncoder, env, sender, "noreply@example.com");
    }

    @Test
    void coachInvitationRequiresTemporaryPasswordThenOtpAndDifferentPassword() throws Exception {
        var sender = mock(JavaMailSender.class);
        var first = new MimeMessage(Session.getInstance(new Properties()));
        var second = new MimeMessage(Session.getInstance(new Properties()));
        var reissued = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(first, second, reissued);
        var mailService = coachService(sender);
        var random = mock(java.security.SecureRandom.class);
        when(random.nextInt(100_000_000)).thenReturn(1234567, 98765432);
        ReflectionTestUtils.setField(mailService, "secureRandom", random);
        String email = "coach@example.com";
        var invitation = new AtomicReference<AccountVerification>();
        when(verificationRepository.saveAndFlush(any(AccountVerification.class))).thenAnswer(inv -> {
            invitation.set(inv.getArgument(0));
            return invitation.get();
        });
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, "registration"))
                .thenAnswer(inv -> Optional.ofNullable(invitation.get()));
        mailService.provisionCoach(7L, coachRequest());
        verify(sender).send(first);
        first.saveChanges();
        assertEquals("coach@example.com", first.getAllRecipients()[0].toString());
        var passwordPattern = java.util.regex.Pattern.compile("(?<=>)[0-9]{8}(?=</p>)");
        var password = passwordPattern.matcher(extractHtml(first));
        assertTrue(password.find());
        assertEquals("01234567", password.group());
        var account = accountRepository.findByEmail(email).orElseThrow();
        assertTrue(passwordEncoder.matches(password.group(), account.getPasswordHash()));
        assertFalse(account.isActive());
        assertNull(invitation.get().getLastSentAt());
        assertThrows(ContractException.class, () -> mailService.resendOtp(new ResendOtpRequest(email, "registration")));
        var issued = mailService.sendLoginOtp(73L, email, account.getPasswordHash());
        assertNull(issued.devOtp());
        assertEquals(0, invitation.get().getResendCount());
        verify(sender).send(second);
        second.saveChanges();
        assertEquals("coach@example.com", second.getAllRecipients()[0].toString());
        var code = java.util.regex.Pattern.compile(">([0-9]{6})</span>").matcher(extractHtml(second));
        assertTrue(code.find());
        var proof = new AccountService.CoachActivation(73L, email, AccountPrincipal.fingerprint(account.getPasswordHash()));
        assertThrows(ContractException.class, () -> mailService.verifyRegistration(new VerifyRegistrationRequest(email, code.group(1))));
        assertThrows(ContractException.class, () -> mailService.completeCoachActivation(proof,
                new ResetPasswordRequest(email, code.group(1), password.group())));
        var confirm = new ResetPasswordRequest(email, code.group(1), "CoachChanged321");
        mailService.completeCoachActivation(proof, confirm);
        assertTrue(account.isActive());
        assertTrue(passwordEncoder.matches("CoachChanged321", account.getPasswordHash()));
        assertThrows(ContractException.class, () -> mailService.completeCoachActivation(proof, confirm));

        var principal = new AccountPrincipal(account);
        mailService.reissueCoachPassword(7L);
        verify(sender).send(reissued);
        reissued.saveChanges();
        var replacement = passwordPattern.matcher(extractHtml(reissued));
        assertTrue(replacement.find());
        assertEquals("98765432", replacement.group());
        assertTrue(passwordEncoder.matches(replacement.group(), account.getPasswordHash()));
        assertFalse(passwordEncoder.matches(password.group(), account.getPasswordHash()));
        assertFalse(principal.currentCoachCredential(account));
        assertFalse(account.isActive());
        assertFalse(passwordEncoder.matches("CoachChanged321", account.getPasswordHash()));
        assertThrows(ContractException.class, () -> mailService.completeCoachActivation(proof, confirm));
        assertEquals(0, invitation.get().getResendCount());
        ReflectionTestUtils.setField(invitation.get(), "issuedAt", LocalDateTime.now().minusHours(25));
        assertThrows(ContractException.class, () -> mailService.sendLoginOtp(73L, email, account.getPasswordHash()));
    }

    @Test
    void coachRegistrationRejectsMissingOrFailingSmtpInDev() {
        var request = coachRequest();
        var missing = assertThrows(ContractException.class, () -> service.provisionCoach(7L, request));
        assertTrue(missing.getMessage().contains("SMTP"));
        var sender = mock(JavaMailSender.class);
        var message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        doThrow(new MailSendException("SMTP failure")).when(sender).send(message);
        var failed = assertThrows(ContractException.class, () -> coachService(sender).provisionCoach(7L, request));
        assertTrue(failed.getMessage().contains("Không thể gửi email"));
    }

    @Test
    void registrationSendsBrandedHtmlOtpEmail() throws Exception {
        var mailSender = mock(JavaMailSender.class);
        var message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);
        when(accountRepository.findByPhone("0901234567")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("mail@example.com")).thenReturn(Optional.empty());
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account account = inv.getArgument(0);
            ReflectionTestUtils.setField(account, "id", 76L);
            return account;
        });
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> inv.getArgument(0));

        var mailService = new AccountServiceImpl(
                accountRepository, verificationRepository, branchRepository, passwordEncoder,
                new MockEnvironment().withProperty("spring.profiles.active", "dev"), mailSender, "noreply@example.com"
        );
        mailService.registerCustomer(
                new RegisterRequest("Nguyễn An", "0901234567", "mail@example.com", "MailPass123")
        );

        verify(mailSender).send(message);
        message.saveChanges();
        assertEquals("[CourtLine Pickleball] Mã xác minh tài khoản của bạn", message.getSubject());
        assertTrue(message.getFrom()[0].toString().contains("CourtLine Pickleball"));
        assertTrue(extractHtml(message).contains("Mã OTP có hiệu lực trong 1 phút (60 giây)"));
        assertTrue(extractHtml(message).contains("Xin chào Nguyễn An"));
    }

    @Test
    void reregisteringPendingAccountWithSameEmailAndPhoneRotatesOtpAndPassword() {
        assertPendingRegistrationCanBeReplaced(true, true);
    }

    @Test
    void reregisteringPendingAccountWithOnlyEmailMatchUpdatesPhone() {
        assertPendingRegistrationCanBeReplaced(false, true);
    }

    @Test
    void reregisteringPendingAccountWithOnlyPhoneMatchUpdatesEmail() {
        assertPendingRegistrationCanBeReplaced(true, false);
    }

    @Test
    void reregisteringAfterExpiryLeavesOldOtpUnconsumedAndBlocksResendToOldEmail() {
        assertPendingRegistrationCanBeReplaced(true, false, true);
    }

    @Test
    void registrationStillRejectsActivePhoneAndLockedEmail() {
        Account active = Account.pendingCustomer("Active", "0901000001", "active@example.com", "hash");
        ReflectionTestUtils.setField(active, "id", 41L);
        active.activate(LocalDateTime.now());
        when(accountRepository.findByPhone("0901000001")).thenReturn(Optional.of(active));
        when(accountRepository.findByEmail("new@example.com")).thenReturn(Optional.empty());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ContractException.class, () ->
                service.registerCustomer(new RegisterRequest("New User", "0901000001", "new@example.com", "NewPass123"))
        ).status());

        Account locked = Account.pendingCustomer("Locked", "0901000002", "locked@example.com", "hash");
        ReflectionTestUtils.setField(locked, "id", 42L);
        locked.lock();
        when(accountRepository.findByPhone("0901000003")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("locked@example.com")).thenReturn(Optional.of(locked));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ContractException.class, () ->
                service.registerCustomer(new RegisterRequest("New User", "0901000003", "locked@example.com", "NewPass123"))
        ).status());
    }

    @Test
    void registrationRejectsPhoneAndEmailMatchingDifferentPendingAccounts() {
        Account phoneAccount = Account.pendingCustomer("Phone Owner", "0901000001", "phone-owner@example.com", "hash");
        Account emailAccount = Account.pendingCustomer("Email Owner", "0901000002", "email-owner@example.com", "hash");
        ReflectionTestUtils.setField(phoneAccount, "id", 51L);
        ReflectionTestUtils.setField(emailAccount, "id", 52L);
        when(accountRepository.findByPhone("0901000001")).thenReturn(Optional.of(phoneAccount));
        when(accountRepository.findByEmail("email-owner@example.com")).thenReturn(Optional.of(emailAccount));

        assertEquals(HttpStatus.CONFLICT, assertThrows(ContractException.class, () ->
                service.registerCustomer(new RegisterRequest(
                        "Conflicting User", "0901000001", "email-owner@example.com", "NewPass123"
                ))
        ).status());
        assertEquals("phone-owner@example.com", phoneAccount.getEmail());
        assertEquals("0901000002", emailAccount.getPhone());
    }

    @Test
    void resetPasswordWithValidOtpUpdatesPasswordHash() {
        Account active = Account.pendingCustomer("0901112222", "reset@example.com", passwordEncoder.encode("OldPass123"));
        ReflectionTestUtils.setField(active, "id", 12L);
        active.activate(java.time.LocalDateTime.now());
        AtomicReference<AccountVerification> savedVerification = new AtomicReference<>();

        when(accountRepository.findByEmail("reset@example.com")).thenReturn(Optional.of(active));
        when(accountRepository.findById(12L)).thenReturn(Optional.of(active));
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> {
            AccountVerification v = inv.getArgument(0);
            savedVerification.set(v);
            return v;
        });

        LocalDateTime requestedAt = LocalDateTime.now();
        OtpChallengeView challenge = service.requestPasswordReset(new ForgotPasswordRequest("reset@example.com"));
        assertTrue(challenge.expiresAt().isAfter(requestedAt.plusSeconds(59)));
        assertTrue(challenge.expiresAt().isBefore(LocalDateTime.now().plusSeconds(61)));
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "reset@example.com", "password_reset"
        )).thenAnswer(inv -> Optional.ofNullable(savedVerification.get()));

        service.resetPassword(new ResetPasswordRequest("reset@example.com", challenge.devOtp(), "NewPass456"));
        assertTrue(passwordEncoder.matches("NewPass456", active.getPasswordHash()));
    }

    @Test
    void adminCreatesStaffAndCannotLockAdmin() {
        var branch = mock(vn.edu.hsf302.pickleball.entity.venue.Branch.class);
        when(branch.getStatus()).thenReturn("active");
        when(branchRepository.findForAssignment(1L)).thenReturn(Optional.of(branch));
        when(accountRepository.existsByPhone("0912345678")).thenReturn(false);
        when(accountRepository.existsByEmail("staff@example.com")).thenReturn(false);
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account a = inv.getArgument(0);
            ReflectionTestUtils.setField(a, "id", 20L);
            return a;
        });

        AccountView staff = service.createStaff(
                new CreateStaffRequest("Nhân viên mới", "0912345678", "staff@example.com", "StaffPass123", 1L)
        );
        assertEquals("Nhân viên mới", staff.name());
        assertEquals("staff", staff.role());
        assertEquals(1L, staff.staffBranchId());
        assertEquals("active", staff.status());

        Account admin = Account.pendingCustomer("0900000001", "admin@example.com", "hash");
        ReflectionTestUtils.setField(admin, "id", 1L);
        ReflectionTestUtils.setField(admin, "role", "admin");
        when(accountRepository.findById(1L)).thenReturn(Optional.of(admin));

        ContractException ex = assertThrows(ContractException.class, () -> service.lockAccount(1L));
        assertEquals(HttpStatus.CONFLICT, ex.status());
    }

    @Test
    void adminAccountListIncludesAdminAccounts() {
        Account admin = Account.pendingCustomer("Quản trị", "0900000001", "admin@example.com", "hash");
        ReflectionTestUtils.setField(admin, "id", 1L);
        ReflectionTestUtils.setField(admin, "role", "admin");
        Account customer = Account.pendingCustomer("Khách", "0900000003", "customer@example.com", "hash");
        ReflectionTestUtils.setField(customer, "id", 2L);
        when(accountRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))).thenReturn(List.of(customer, admin));

        List<AccountView> accounts = service.listManagedAccounts();

        assertEquals(2, accounts.size());
        assertEquals("admin", accounts.get(1).role());
    }

    @Test
    void unverifiedCustomerCannotBeLockedThenActivatedByUnlocking() {
        Account pending = Account.pendingCustomer("Chưa xác minh", "0901234567", "pending@example.com", "hash");
        ReflectionTestUtils.setField(pending, "id", 21L);
        when(accountRepository.findById(21L)).thenReturn(Optional.of(pending));

        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ContractException.class, () -> service.lockAccount(21L)).status());
        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ContractException.class, () -> service.unlockAccount(21L)).status());
        assertEquals("pending_verification", pending.getStatus());
    }

    @Test
    void resendOtpEnforcesCooldownAndResendLimit() {
        LocalDateTime now = LocalDateTime.now();
        AccountVerification cooldown = AccountVerification.issue(
                31L, "cooldown@example.com", "registration", new byte[32], now, now.plusMinutes(10)
        );
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "cooldown@example.com", "registration"
        )).thenReturn(Optional.of(cooldown));
        stubPendingOtpAccount("cooldown@example.com", 31L);

        ContractException cooldownError = assertThrows(ContractException.class, () ->
                service.resendOtp(new ResendOtpRequest("cooldown@example.com", "registration"))
        );
        assertEquals(HttpStatus.CONFLICT, cooldownError.status());

        AccountVerification exhausted = AccountVerification.issue(
                32L, "limit@example.com", "registration", new byte[32],
                now.minusMinutes(20), now.minusMinutes(19)
        );
        for (int attempt = 0; attempt < 5; attempt++) {
            LocalDateTime sentAt = LocalDateTime.now().minusSeconds(120);
            exhausted.refreshOtp(new byte[32], sentAt, sentAt.plusSeconds(60));
        }
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "limit@example.com", "registration"
        )).thenReturn(Optional.of(exhausted));
        stubPendingOtpAccount("limit@example.com", 32L);

        ContractException limitError = assertThrows(ContractException.class, () ->
                service.resendOtp(new ResendOtpRequest("limit@example.com", "registration"))
        );
        assertEquals(HttpStatus.CONFLICT, limitError.status());
        assertEquals(5, exhausted.getResendCount());
    }

    @Test
    void resendChallengeUsesThirtySecondCooldownAndSixtySecondExpiry() {
        LocalDateTime sentAt = LocalDateTime.now().minusSeconds(31);
        AccountVerification verification = AccountVerification.issue(
                33L, "resend@example.com", "registration", new byte[32], sentAt, sentAt.plusSeconds(60)
        );
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "resend@example.com", "registration"
        )).thenReturn(Optional.of(verification));
        stubPendingOtpAccount("resend@example.com", 33L);
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> inv.getArgument(0));
        LocalDateTime before = LocalDateTime.now();

        var sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        OtpChallengeView challenge = coachService(sender).resendOtp(
                new ResendOtpRequest("resend@example.com", "registration")
        );

        assertEquals(30, challenge.resendCooldownSeconds());
        assertTrue(challenge.expiresAt().isAfter(before.plusSeconds(59)));
        assertTrue(challenge.expiresAt().isBefore(LocalDateTime.now().plusSeconds(61)));
    }

    private String extractHtml(MimeMessage message) throws Exception {
        return findHtmlPart(message);
    }

    private String findHtmlPart(Part part) throws Exception {
        if (part.isMimeType("text/html")) return part.getContent().toString();
        Object content = part.getContent();
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                String html = findHtmlPart(multipart.getBodyPart(i));
                if (!html.isEmpty()) return html;
            }
        }
        return "";
    }

    @Test
    void pendingLoginSendsOnceAndReusesRecentCodeForBothRoles() throws Exception {
        for (boolean coach : List.of(false, true)) {
            String email = coach ? "coach@example.test" : "customer@example.test";
            long id = coach ? 41L : 42L;
            Account account = coach ? Account.pendingCoach("An", "0901234567", email, "hash", 7L)
                    : Account.pendingCustomer("0901234567", email, "hash");
            ReflectionTestUtils.setField(account, "id", id);
            when(accountRepository.findByIdForUpdate(id)).thenReturn(Optional.of(account));
            when(accountRepository.findByEmail(email)).thenReturn(Optional.of(account));
            when(accountRepository.activeCoach(7L)).thenReturn(1);
            var past = LocalDateTime.now().minusMinutes(2);
            var previous = AccountVerification.issue(id, email, "registration", new byte[32], past, past.plusMinutes(1));
            when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(email, "registration"))
                    .thenReturn(Optional.of(previous));
            var sender = mock(JavaMailSender.class);
            var message = new MimeMessage(Session.getInstance(new Properties()));
            when(sender.createMimeMessage()).thenReturn(message);
            var mailService = coachService(sender);
            var issued = mailService.sendLoginOtp(id, email, "hash");
            var retry = mailService.sendLoginOtp(id, email, "hash");
            verify(sender).send(message);
            assertEquals(email, message.getAllRecipients()[0].toString());
            assertEquals(issued.expiresAt(), retry.expiresAt());
            assertNull(issued.devOtp());
            assertNull(retry.devOtp());
            assertEquals(1, previous.getResendCount());
        }
    }

    private void stubPendingOtpAccount(String email, Long id) {
        Account account = Account.pendingCustomer("0901234567", email, "hash");
        ReflectionTestUtils.setField(account, "id", id);
        when(accountRepository.findByEmail(email)).thenReturn(Optional.of(account));
    }

    private void assertPendingRegistrationCanBeReplaced(boolean phoneMatches, boolean emailMatches) {
        assertPendingRegistrationCanBeReplaced(phoneMatches, emailMatches, false);
    }

    private void assertPendingRegistrationCanBeReplaced(boolean phoneMatches, boolean emailMatches, boolean expired) {
        AccountRepository accounts = mock(AccountRepository.class);
        AccountVerificationRepository verifications = mock(AccountVerificationRepository.class);
        BranchRepository branches = mock(BranchRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("dev");
        AccountServiceImpl registrationService = new AccountServiceImpl(
                accounts, verifications, branches, encoder, environment
        );

        String oldPhone = "0901234567";
        String oldEmail = "old@example.test";
        String newPhone = phoneMatches ? oldPhone : "0907654321";
        String newEmail = emailMatches ? oldEmail : "new@example.test";
        String oldPassword = "OldPassword123";
        String newPassword = "NewPassword456";
        AtomicReference<Account> savedAccount = new AtomicReference<>();
        List<AccountVerification> savedVerifications = new ArrayList<>();

        when(accounts.findByPhone(any(String.class))).thenAnswer(inv -> Optional.ofNullable(savedAccount.get())
                .filter(account -> account.getPhone().equals(inv.getArgument(0))));
        when(accounts.findByEmail(any(String.class))).thenAnswer(inv -> Optional.ofNullable(savedAccount.get())
                .filter(account -> account.getEmail().equals(inv.getArgument(0))));
        when(accounts.save(any(Account.class))).thenAnswer(inv -> {
            Account account = inv.getArgument(0);
            if (account.getId() == null) ReflectionTestUtils.setField(account, "id", 91L);
            savedAccount.set(account);
            return account;
        });
        when(verifications.save(any(AccountVerification.class))).thenAnswer(inv -> {
            AccountVerification verification = inv.getArgument(0);
            if (!savedVerifications.contains(verification)) savedVerifications.add(verification);
            return verification;
        });
        when(verifications.findByAccountIdAndPurposeAndConsumedAtIsNull(91L, "registration"))
                .thenAnswer(inv -> savedVerifications.stream()
                        .filter(verification -> verification.getConsumedAt() == null)
                        .toList());
        when(verifications.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(any(String.class), any(String.class)))
                .thenAnswer(inv -> savedVerifications.stream()
                        .filter(verification -> verification.getTargetEmail().equals(inv.getArgument(0))
                                && verification.getPurpose().equals(inv.getArgument(1)))
                        .reduce((previous, latest) -> latest));

        registrationService.registerCustomer(
                new RegisterRequest("Original Name", oldPhone, oldEmail, oldPassword)
        );
        Account pending = savedAccount.get();
        AccountVerification oldOtp = savedVerifications.get(0);
        if (expired) {
            LocalDateTime oldTime = LocalDateTime.now().minusMinutes(2);
            ReflectionTestUtils.setField(oldOtp, "issuedAt", oldTime);
            ReflectionTestUtils.setField(oldOtp, "expiresAt", oldTime.plusMinutes(1));
        }
        assertEquals("pending_verification", pending.getStatus());

        OtpChallengeView replacement = registrationService.registerCustomer(
                new RegisterRequest("Updated Name", newPhone, newEmail, newPassword)
        );

        assertEquals(91L, pending.getId());
        assertEquals("Updated Name", pending.getDisplayName());
        assertEquals(newPhone, pending.getPhone());
        assertEquals(newEmail, pending.getEmail());
        assertEquals("pending_verification", pending.getStatus());
        assertTrue(encoder.matches(newPassword, pending.getPasswordHash()));
        assertFalse(encoder.matches(oldPassword, pending.getPasswordHash()));
        if (expired) {
            assertNull(oldOtp.getConsumedAt());
            assertThrows(ContractException.class,
                    () -> registrationService.resendOtp(new ResendOtpRequest(oldEmail, "registration")));
        } else {
            assertNotNull(oldOtp.getConsumedAt());
        }
        assertEquals(newEmail, replacement.email());
        assertTrue(replacement.devOtp().matches("\\d{6}"));

        AccountView verified = registrationService.verifyRegistration(
                new VerifyRegistrationRequest(newEmail, replacement.devOtp())
        );
        assertEquals("active", verified.status());
        assertTrue(encoder.matches(newPassword, pending.getPasswordHash()));
        assertFalse(encoder.matches(oldPassword, pending.getPasswordHash()));
    }
}
