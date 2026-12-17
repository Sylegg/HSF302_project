package vn.edu.hsf302.pickleball.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;
import vn.edu.hsf302.pickleball.service.account.AccountService.CoachActivation;
import vn.edu.hsf302.pickleball.service.account.AccountService;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts;
    private static final String COACH_ACTIVATION = CoachActivation.class.getName();

    private final AuthenticationManager authenticationManager;
    private final UserDetailsService accountUsers;
    private final PasswordEncoder passwords;
    private final AccountService accountService;
    private final SessionAuthenticationStrategy sessionStrategy;
    private final SecurityContextRepository contexts;

    AuthController(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
                   SecurityContextRepository contexts, vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts,
                   UserDetailsService accountUsers, PasswordEncoder passwords, AccountService accountService) {
        this.accountUsers = accountUsers;
        this.passwords = passwords;
        this.accountService = accountService;
        this.accounts = accounts;
        this.authenticationManager = authenticationManager;
        this.sessionStrategy = sessionStrategy;
        this.contexts = contexts;
    }

    @GetMapping("/csrf")
    ResponseEntity<CsrfView> csrf(CsrfToken csrf) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new CsrfView(csrf.getHeaderName(), csrf.getToken()));
    }

    @PostMapping(path = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<?> login(@Valid @RequestBody LoginRequest login, HttpServletRequest request,
                                               HttpServletResponse response) {
        if (request.getSession(false) != null) request.getSession().removeAttribute(COACH_ACTIVATION);
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(login.identifier(), login.password()));
        } catch (DisabledException pending) {
            return requestVerification(login, request);
        }
        sessionStrategy.onAuthentication(authentication, request, response);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return me(authentication);
    }

    private ResponseEntity<?> requestVerification(LoginRequest login, HttpServletRequest request) {
        // Spring checks the disabled flag before checking credentials.
        var user = (AccountPrincipal) accountUsers.loadUserByUsername(login.identifier());
        if (user.isEnabled() || !user.isAccountNonLocked() || !passwords.matches(login.password(), user.getPassword())) {
            throw new BadCredentialsException("Invalid credentials");
        }
        var problem = ProblemResponses.problem(HttpStatus.UNAUTHORIZED, "ACCOUNT_PENDING_VERIFICATION",
                "Tài khoản chưa xác minh email.");
        if (user.coachId() != null) {
            var session = request.getSession();
            request.changeSessionId();
            session.setAttribute(COACH_ACTIVATION, new CoachActivation(user.accountId(), user.email(),
                    AccountPrincipal.fingerprint(user.getPassword())));
            problem.setProperty("coachActivation", true);
        }
        try {
            var challenge = accountService.sendLoginOtp(user.accountId(), user.email(), user.getPassword());
            problem.setProperty("expiresAt", challenge.expiresAt());
            problem.setProperty("resendCooldownSeconds", challenge.resendCooldownSeconds());
        } catch (ContractException error) {
            problem.setProperty("deliveryError", error.getMessage());
        }
        problem.setProperty("email", user.email());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problem);
    }

    private CoachActivation activation(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null && session.getAttribute(COACH_ACTIVATION) instanceof CoachActivation pending) {
            return pending;
        }
        throw ContractException.forbidden("Phiên xác minh đã hết hạn. Hãy đăng nhập lại bằng mật khẩu tạm.");
    }

    @PostMapping("/coach-activation/resend")
    ResponseEntity<?> resendCoach(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(accountService.resendCoachOtp(activation(request)));
    }

    @PostMapping("/coach-activation/confirm")
    ResponseEntity<Void> confirmCoach(HttpServletRequest request, @Valid @RequestBody ResetPasswordRequest body) {
        accountService.completeCoachActivation(activation(request), body);
        request.getSession().removeAttribute(COACH_ACTIVATION);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    ResponseEntity<AuthenticatedAccount> me(Authentication authentication) {
        var principal = (AccountPrincipal) authentication.getPrincipal();
        var branchId = principal.staffBranchId();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new AuthenticatedAccount(Long.toString(principal.accountId()),
                        principal.coachId() == null ? principal.displayName() : accounts.findById(principal.accountId()).map(a -> a.getDisplayName()).orElse(principal.displayName()),
                        principal.email(), principal.phone(), principal.actor().role(),
                        branchId == null ? null : branchId.toString(),
                        branchId == null ? null : branchId.toString()));
    }

    record LoginRequest(
            @NotBlank(message = "Nhập số điện thoại hoặc email.")
            @Size(max = 254, message = "Định danh đăng nhập quá dài.") String identifier,
            @NotBlank(message = "Mật khẩu không được để trống.")
            @Size(max = 255, message = "Mật khẩu đăng nhập quá dài.") String password
    ) {
        LoginRequest {
            if (identifier != null) {
                identifier = identifier.trim();
                if (identifier.contains("@")) identifier = identifier.toLowerCase(java.util.Locale.ROOT);
            }
        }
    }
    record CsrfView(String headerName, String token) {}
    record AuthenticatedAccount(String accountId, String displayName, String email, String phone, String role,
                                @JsonInclude(JsonInclude.Include.NON_NULL)
                                String branchId,
                                @JsonInclude(JsonInclude.Include.NON_NULL)
                                String staffBranchId) {}
}
