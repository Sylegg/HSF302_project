package vn.edu.hsf302.pickleball.service.account;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.CreateStaffRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ForgotPasswordRequest;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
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

        when(accountRepository.existsByPhone("0901234567")).thenReturn(false);
        when(accountRepository.existsByEmail("tu@example.com")).thenReturn(false);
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
                new RegisterRequest("0901234567", "Tu@Example.com", "Secret123")
        );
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
        assertEquals("active", verified.status());
        assertNotNull(verified.emailVerifiedAt());
    }

    @Test
    void verifyWithWrongOtpIncrementsFailedAttemptsAndThrows() {
        Account account = Account.pendingCustomer("0909998888", "fail@example.com", "hash");
        ReflectionTestUtils.setField(account, "id", 11L);
        AtomicReference<AccountVerification> savedVerification = new AtomicReference<>();

        when(accountRepository.existsByPhone("0909998888")).thenReturn(false);
        when(accountRepository.existsByEmail("fail@example.com")).thenReturn(false);
        when(accountRepository.save(any(Account.class))).thenReturn(account);
        when(verificationRepository.save(any(AccountVerification.class))).thenAnswer(inv -> {
            AccountVerification v = inv.getArgument(0);
            savedVerification.set(v);
            return v;
        });

        OtpChallengeView challenge = service.registerCustomer(
                new RegisterRequest("0909998888", "fail@example.com", "Secret123")
        );
        String wrongOtp = "000000".equals(challenge.devOtp()) ? "111111" : "000000";

        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "fail@example.com", "registration"
        )).thenAnswer(inv -> Optional.ofNullable(savedVerification.get()));

        ContractException ex = assertThrows(ContractException.class, () ->
                service.verifyRegistration(new VerifyRegistrationRequest("fail@example.com", wrongOtp))
        );
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.status());
        assertEquals(1, savedVerification.get().getFailedAttempts());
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

        OtpChallengeView challenge = service.requestPasswordReset(new ForgotPasswordRequest("reset@example.com"));
        when(verificationRepository.findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(
                "reset@example.com", "password_reset"
        )).thenAnswer(inv -> Optional.ofNullable(savedVerification.get()));

        service.resetPassword(new ResetPasswordRequest("reset@example.com", challenge.devOtp(), "NewPass456"));
        assertTrue(passwordEncoder.matches("NewPass456", active.getPasswordHash()));
    }

    @Test
    void adminCreatesStaffAndCannotLockAdmin() {
        when(branchRepository.existsById(1L)).thenReturn(true);
        when(accountRepository.existsByPhone("0912345678")).thenReturn(false);
        when(accountRepository.existsByEmail("staff@example.com")).thenReturn(false);
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account a = inv.getArgument(0);
            ReflectionTestUtils.setField(a, "id", 20L);
            return a;
        });

        AccountView staff = service.createStaff(
                new CreateStaffRequest("0912345678", "staff@example.com", "StaffPass123", 1L)
        );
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
}