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
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.entity.account.Account;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.service.VenueSummary;

@ActiveProfiles("dev")
@WebMvcTest({AccountController.class, AuthController.class, HomeController.class, RulesController.class})
@Import(SecurityConfiguration.class)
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
    @MockitoBean VenueSummary branches;
    @MockitoBean JdbcTemplate jdbc;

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
                .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING_VERIFICATION"));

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
