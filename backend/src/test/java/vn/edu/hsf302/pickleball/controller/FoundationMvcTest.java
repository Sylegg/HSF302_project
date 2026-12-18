package vn.edu.hsf302.pickleball.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.config.SecurityConfiguration;
import vn.edu.hsf302.pickleball.controller.account.AccountController;
import vn.edu.hsf302.pickleball.controller.coach.CoachPortalController;
import vn.edu.hsf302.pickleball.controller.coach.CoachReminderAdminController;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.entity.account.Account;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.service.coach.CoachPortal;
import vn.edu.hsf302.pickleball.service.coach.Coaches;
import vn.edu.hsf302.pickleball.service.coach.CoachReminderService;
import vn.edu.hsf302.pickleball.service.VenueSummary;

@ActiveProfiles({"dev","legacy-api"})
@WebMvcTest({AccountController.class, AuthController.class, HomeController.class, RulesController.class,
        CoachReminderAdminController.class, CoachPortalController.class,
        vn.edu.hsf302.pickleball.controller.coach.CoachPayrollController.class})
@Import({SecurityConfiguration.class, SessionLogin.class})
class FoundationMvcTest {
    private static final String API = "/api/v1";
    private static final String LOGIN = """
            {"identifier":"  +12025550102  ","password":"demo-password"}
            """;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired PasswordEncoder passwords;
    @MockitoBean AccountRepository accounts;
    @MockitoBean AccountService accountService;
    @MockitoBean CoachPortal coachPortal;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.Coaches coaches;
    @MockitoBean CoachReminderService coachReminders;
    @MockitoBean VenueSummary branches;
    @MockitoBean JdbcTemplate jdbc;
    @MockitoBean vn.edu.hsf302.pickleball.service.coach.CoachPayroll payroll;

    @Test
    void payrollIsAdminOnlyAndAcceptsMonthInput() throws Exception {
        String path=API+"/admin/coach-payroll?month=2026-12";
        for (String role : new String[]{"COACH","STAFF","CUSTOMER"}) {
            mvc.perform(get(path).with(user("demo").roles(role))).andExpect(status().isForbidden());
        }
        mvc.perform(get(API+"/coach/me/income?from=2026-12-01&to=2026-12-31")
                .with(user("demo").roles("CUSTOMER"))).andExpect(status().isForbidden());
        when(payroll.roster(java.time.YearMonth.of(2026,12))).thenReturn(java.util.List.of());
        mvc.perform(get(path).with(user("demo").roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(content().json("[]"));
    }

    @Test
    void guestCanReadPublishedRulesButCannotWrite() throws Exception {
        mvc.perform(get(API + "/rules"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("application/json"))
                .andExpect(header().doesNotExist("Set-Cookie"))
                .andExpect(jsonPath("$.source").value("https://usapickleball.org/docs/rules/USAP-Official-Rulebook.pdf"))
                .andExpect(jsonPath("$.edition").value("2026"))
                .andExpect(jsonPath("$.content.highlights").isNotEmpty())
                .andExpect(jsonPath("$.content.sections[*].id", contains("diagram", "scoring", "serve", "kitchen", "faults")))
                .andExpect(jsonPath("$.content.sections[3].title").value(containsString("Kitchen")))
                .andExpect(jsonPath("$.content.courtZones.baseline.detail").isNotEmpty());
        mvc.perform(post(API + "/rules").with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void publicSummaryAndSecurityErrorsUseJson() throws Exception {
        when(branches.countBranches()).thenReturn(1L);
        mvc.perform(get(API + "/foundation/summary")).andExpect(status().isOk())
                .andExpect(jsonPath("$.branchCount").value(1));
        mvc.perform(get(API + "/auth/me")).andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("AUTH_REQUIRED"));
        mvc.perform(post(API + "/auth/login").contentType("application/json").content(LOGIN))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get(API + "/ops/branches/1/dashboard").with(user("demo").roles("CUSTOMER")))
                .andExpect(status().isForbidden());
        mvc.perform(get(API + "/admin/accounts").with(user("demo").roles("STAFF")))
                .andExpect(status().isForbidden());
        mvc.perform(get(API + "/missing").with(user("demo").roles("CUSTOMER")))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void registrationEndpointReturnsChallengeForVerificationPage() throws Exception {
        when(accountService.registerCustomer(any(RegisterRequest.class))).thenReturn(
                new OtpChallengeView("renewed@example.com", "registration", LocalDateTime.now().plusSeconds(60), 30, null)
        );

        mvc.perform(post(API + "/auth/register").with(csrf())
                        .contentType("application/json")
                        .content(json.writeValueAsString(new RegisterRequest(
                                "Updated Customer", "0901234567", "renewed@example.com", "NewPassword456"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("renewed@example.com"))
                .andExpect(jsonPath("$.purpose").value("registration"))
                .andExpect(jsonPath("$.resendCooldownSeconds").value(30));
    }

    @Test
    void registrationValidationReturnsVietnameseFieldErrors() throws Exception {
        mvc.perform(post(API + "/auth/register").with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"name":"A","phone":"123","email":"invalid","password":"onlyletters"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors").isArray())
                .andExpect(jsonPath("$.fieldErrors[0].message").isNotEmpty())
                .andExpect(content().string(containsString("Họ và tên")));
        verify(accountService, never()).registerCustomer(any(RegisterRequest.class));
    }

    @Test
    void pendingCustomerCannotLoginUntilVerifiedAndOnlyUpdatedPasswordWorks() throws Exception {
        var account = mock(Account.class);
        AtomicReference<Boolean> active = new AtomicReference<>(false);
        String oldPassword = "OldPassword123";
        String newPassword = "NewPassword456";
        AtomicReference<String> passwordHash = new AtomicReference<>(passwords.encode(oldPassword));
        when(account.getId()).thenReturn(43L);
        when(account.getPhone()).thenReturn("0901234567");
        when(account.getDisplayName()).thenReturn("Pending Customer");
        when(account.getEmail()).thenReturn("pending@example.test");
        when(account.getRole()).thenReturn("customer");
        when(account.getStaffBranchId()).thenReturn(null);
        when(account.getPasswordHash()).thenAnswer(invocation -> passwordHash.get());
        when(account.isActive()).thenAnswer(invocation -> active.get());
        when(accounts.findByPhone("0901234567")).thenReturn(Optional.of(account));

        String newPasswordRequest = json.writeValueAsString(
                java.util.Map.of("identifier", "0901234567", "password", newPassword)
        );
        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json").content(newPasswordRequest))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.email").doesNotExist());
        verify(accountService, never()).sendLoginOtp(org.mockito.ArgumentMatchers.anyLong(), any(), any());
        var validPending = json.writeValueAsString(java.util.Map.of("identifier", "0901234567", "password", oldPassword));
        when(accountService.sendLoginOtp(43L, account.getEmail(), passwordHash.get()))
                .thenReturn(new OtpChallengeView("pending@example.test", "registration", LocalDateTime.now().plusMinutes(1), 30, null));
        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json").content(validPending))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.email").value("pending@example.test"))
                .andExpect(jsonPath("$.resendCooldownSeconds").value(30))
                .andExpect(jsonPath("$.devOtp").doesNotExist())
                .andExpect(request().sessionAttributeDoesNotExist("SPRING_SECURITY_CONTEXT"));

        active.set(true);
        passwordHash.set(passwords.encode(newPassword));
        String oldPasswordRequest = json.writeValueAsString(
                java.util.Map.of("identifier", "0901234567", "password", oldPassword)
        );
        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json").content(oldPasswordRequest))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json").content(newPasswordRequest))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Pending Customer"));
    }

    @Test
    void pendingCoachUsingEmailSeesDeliveryErrorWithoutStartingSession() throws Exception {
        var account = Account.pendingCoach("An", "0909876543", "coach@example.test", passwords.encode("CoachPass123"), 7L);
        org.springframework.test.util.ReflectionTestUtils.setField(account, "id", 67L);
        when(accounts.findByEmail("coach@example.test")).thenReturn(Optional.of(account));
        when(accounts.activeCoach(7L)).thenReturn(1);
        when(accountService.sendLoginOtp(67L, account.getEmail(), account.getPasswordHash()))
                .thenThrow(vn.edu.hsf302.pickleball.exception.ContractException.validation("Chưa cấu hình SMTP"));
        mvc.perform(post(API + "/auth/login").with(csrf()).contentType("application/json")
                        .content(json.writeValueAsString(java.util.Map.of("identifier", "Coach@example.test", "password", "CoachPass123"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.email").value("coach@example.test"))
                .andExpect(jsonPath("$.coachActivation").value(true))
                .andExpect(jsonPath("$.deliveryError").value(containsString("SMTP")))
                .andExpect(jsonPath("$.devOtp").doesNotExist())
                .andExpect(request().sessionAttributeDoesNotExist("SPRING_SECURITY_CONTEXT"));
    }

    @Test
    void coachActivationRequiresTemporaryLoginAndAdminReissueIsProtected() throws Exception {
        mvc.perform(post(API + "/auth/coach-activation/resend").with(csrf())).andExpect(status().isForbidden());
        mvc.perform(post(API + "/auth/coach-activation/confirm").with(csrf()).contentType("application/json")
                .content(json.writeValueAsString(java.util.Map.of("email","coach@example.test","otp","123456","newPassword","New12345"))))
                .andExpect(status().isForbidden());
        mvc.perform(post(API + "/admin/coaches/7/temporary-password").with(user("staff").roles("STAFF")).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void lockedAccountLoginReturnsSpecificVietnameseError() throws Exception {
        var account = mock(Account.class);
        when(account.getId()).thenReturn(44L);
        when(account.getPhone()).thenReturn("0901000000");
        when(account.getDisplayName()).thenReturn("Locked");
        when(account.getEmail()).thenReturn("locked@example.test");
        when(account.getRole()).thenReturn("customer");
        when(account.getStatus()).thenReturn("locked");
        when(account.getPasswordHash()).thenReturn(passwords.encode("LockPass123"));
        when(account.isActive()).thenReturn(false);
        when(accounts.findByPhone("0901000000")).thenReturn(Optional.of(account));

        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"identifier":"0901000000","password":"LockPass123"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"))
                .andExpect(jsonPath("$.detail").value(containsString("đã bị khóa")));
    }

    @Test
    void activeCoachAccountCanLoginImmediately() throws Exception {
        var account = mock(Account.class);
        when(account.getId()).thenReturn(84L);
        when(account.getCoachId()).thenReturn(701L);
        when(account.getPhone()).thenReturn("0907654321");
        when(account.getDisplayName()).thenReturn("Huấn luyện viên");
        when(account.getEmail()).thenReturn("coach@gmail.com");
        when(account.getRole()).thenReturn("coach");
        when(account.getStatus()).thenReturn("active");
        when(account.getPasswordHash()).thenReturn(passwords.encode("CoachPass123"));
        when(account.isActive()).thenReturn(true);
        when(accounts.findByPhone("0907654321")).thenReturn(Optional.of(account));
        when(accounts.findById(84L)).thenReturn(Optional.of(account));
        when(accounts.activeCoach(701L)).thenReturn(1);

        mvc.perform(post(API + "/auth/login").with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"identifier":"0907654321","password":"CoachPass123"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("coach"))
                .andExpect(jsonPath("$.email").value("coach@gmail.com"))
                .andExpect(jsonPath("$.displayName").value("Huấn luyện viên"));
    }

    @Test
    void adminCoachProvisioningAcceptsPasswordAndReturnsActiveAccountWithoutOtp() throws Exception {
        when(accountService.provisionCoach(
                org.mockito.ArgumentMatchers.eq(701L), any(RegisterRequest.class)))
                .thenReturn(new AccountView(84L, "Huấn luyện viên", "coach", null,
                        "0907654321", "coach@gmail.com", "active", null, null, null));

        mvc.perform(post(API + "/admin/coaches/701/account").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType("application/json")
                        .content("""
                                {"name":"Huấn luyện viên","phone":"0907654321",
                                 "email":"Coach@Gmail.com","password":"CoachPass123"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("coach"))
                .andExpect(jsonPath("$.status").value("active"))
                .andExpect(jsonPath("$.email").value("coach@gmail.com"));
        verify(accountService).provisionCoach(
                org.mockito.ArgumentMatchers.eq(701L), any(RegisterRequest.class));
    }

    @Test
    void manualCoachReminderEndpointIsAdminOnly() throws Exception {
        when(coachReminders.sendTomorrow()).thenReturn(
                new CoachReminderService.ReminderRun(java.time.LocalDate.of(2026, 12, 17), 1, 0, 0)
        );

        mvc.perform(post(API + "/admin/coaches/reminders/send-tomorrow")
                        .with(user("staff").roles("STAFF")).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(post(API + "/admin/coaches/reminders/send-tomorrow")
                        .with(user("admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sent").value(1))
                .andExpect(jsonPath("$.date").value("2026-12-17"));
    }

    @Test
    void staffCanOnlyEnterRoutesForTheirCurrentBranch() throws Exception {
        var account = mock(Account.class);
        when(account.getId()).thenReturn(17L);
        when(account.getPhone()).thenReturn("+12025550101");
        when(account.getDisplayName()).thenReturn("Staff Demo");
        when(account.getEmail()).thenReturn("staff@example.test");
        when(account.getRole()).thenReturn("staff");
        when(account.getStaffBranchId()).thenReturn(5L);
        when(account.getPasswordHash()).thenReturn("unused");
        when(account.isActive()).thenReturn(true);
        when(accounts.findById(17L)).thenReturn(Optional.of(account));
        var staff = new AccountPrincipal(account);

        mvc.perform(get(API + "/ops/branches/6/dashboard").with(user(staff)))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get(API + "/ops/branches/5/dashboard").with(user(staff)))
                .andExpect(status().isNotFound());
        mvc.perform(get(API + "/auth/me").with(user(staff)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountId").value("17"))
                .andExpect(jsonPath("$.displayName").value("Staff Demo"))
                .andExpect(jsonPath("$.email").value("staff@example.test"))
                .andExpect(jsonPath("$.phone").value("+12025550101"))
                .andExpect(jsonPath("$.role").value("staff"))
                .andExpect(jsonPath("$.branchId").value("5"))
                .andExpect(jsonPath("$.staffBranchId").value("5"));
        when(accounts.findById(17L)).thenThrow(new org.springframework.dao.DataAccessResourceFailureException("offline"));
        mvc.perform(get(API + "/ops/branches/5/dashboard").with(user(staff)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("TEMPORARILY_UNAVAILABLE"));
        org.mockito.Mockito.doReturn(Optional.of(account)).when(accounts).findById(17L);
        when(account.isActive()).thenReturn(false);
        mvc.perform(get(API + "/ops/branches/5/dashboard").with(user(staff)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void browserCanLogInRefreshCsrfAndLogOut() throws Exception {
        var account = mock(Account.class);
        when(account.getId()).thenReturn(42L);
        when(account.getPhone()).thenReturn("+12025550102");
        when(account.getDisplayName()).thenReturn("Customer Demo");
        when(account.getEmail()).thenReturn("customer@example.test");
        when(account.getRole()).thenReturn("customer");
        when(account.getStaffBranchId()).thenReturn(null);
        when(account.getPasswordHash()).thenReturn(passwords.encode("demo-password"));
        when(account.isActive()).thenReturn(true);
        when(accounts.findByPhone("+12025550102")).thenReturn(Optional.of(account));
        when(accounts.findById(42L)).thenReturn(Optional.of(account));

        var bootstrap = mvc.perform(get(API + "/auth/csrf")).andExpect(status().isOk()).andReturn();
        var session = (MockHttpSession) bootstrap.getRequest().getSession(false);
        var token = json.readTree(bootstrap.getResponse().getContentAsString()).get("token").asText();
        var initialSessionId = session.getId();

        mvc.perform(post(API + "/auth/login").session(session).header("X-CSRF-TOKEN", token)
                        .contentType("application/json").content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        mvc.perform(post(API + "/auth/login").session(session).header("X-CSRF-TOKEN", token)
                        .contentType("application/json").content(LOGIN.replace("demo-password", "bad-password")))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        mvc.perform(post(API + "/auth/login").session(session).header("X-CSRF-TOKEN", token)
                        .contentType("application/json").content(LOGIN))
                .andExpect(status().isOk()).andExpect(jsonPath("$.accountId").value("42"))
                .andExpect(jsonPath("$.displayName").value("Customer Demo"))
                .andExpect(jsonPath("$.email").value("customer@example.test"))
                .andExpect(jsonPath("$.phone").value("+12025550102"))
                .andExpect(jsonPath("$.role").value("customer"))
                .andExpect(jsonPath("$.branchId").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());
        org.junit.jupiter.api.Assertions.assertNotEquals(initialSessionId, session.getId());
        mvc.perform(get(API + "/auth/me").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.accountId").value("42"))
                .andExpect(jsonPath("$.displayName").value("Customer Demo"))
                .andExpect(jsonPath("$.email").value("customer@example.test"))
                .andExpect(jsonPath("$.phone").value("+12025550102"))
                .andExpect(jsonPath("$.role").value("customer"));
        mvc.perform(post(API + "/auth/logout").session(session).header("X-CSRF-TOKEN", token))
                .andExpect(status().isForbidden());

        var fresh = mvc.perform(get(API + "/auth/csrf").session(session)).andExpect(status().isOk()).andReturn();
        var freshToken = json.readTree(fresh.getResponse().getContentAsString()).get("token").asText();
        mvc.perform(post(API + "/auth/logout").session(session).header("X-CSRF-TOKEN", freshToken))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertTrue(session.isInvalid());
        mvc.perform(get(API + "/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void blankDisplayNameFallsBackToEmailOrPhone() {
        var withEmail = mock(Account.class);
        when(withEmail.getId()).thenReturn(1L);
        when(withEmail.getPhone()).thenReturn("0900000003");
        when(withEmail.getPasswordHash()).thenReturn("unused");
        when(withEmail.getRole()).thenReturn("customer");
        when(withEmail.getDisplayName()).thenReturn("  ");
        when(withEmail.getEmail()).thenReturn("customer@example.test");
        assertEquals("customer@example.test", new AccountPrincipal(withEmail).displayName());

        var withoutEmail = mock(Account.class);
        when(withoutEmail.getId()).thenReturn(2L);
        when(withoutEmail.getPhone()).thenReturn("0900000003");
        when(withoutEmail.getPasswordHash()).thenReturn("unused");
        when(withoutEmail.getRole()).thenReturn("customer");
        when(withoutEmail.getDisplayName()).thenReturn(null);
        when(withoutEmail.getEmail()).thenReturn(" ");
        assertEquals("0900000003", new AccountPrincipal(withoutEmail).displayName());
    }
}
