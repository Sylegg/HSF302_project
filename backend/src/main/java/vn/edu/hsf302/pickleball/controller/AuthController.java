package vn.edu.hsf302.pickleball.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts;
    private final SessionLogin sessions;

    AuthController(SessionLogin sessions, vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts) {
        this.sessions = sessions;
        this.accounts = accounts;
    }

    @GetMapping("/csrf")
    ResponseEntity<CsrfView> csrf(CsrfToken csrf) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new CsrfView(csrf.getHeaderName(), csrf.getToken()));
    }

    @PostMapping(path = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<?> login(@Valid @RequestBody SessionLogin.LoginRequest login, HttpServletRequest request,
                            HttpServletResponse response) {
        var result = sessions.login(login,request,response);
        if (result.authenticated() != null) return me(result.authenticated());
        var problem = ProblemResponses.problem(HttpStatus.UNAUTHORIZED, "ACCOUNT_PENDING_VERIFICATION",
                "Tài khoản chưa xác minh email.");
        problem.setProperty("email",result.email());
        if (result.coach()) problem.setProperty("coachActivation",true);
        if (result.challenge() != null) {
            problem.setProperty("expiresAt",result.challenge().expiresAt());
            problem.setProperty("resendCooldownSeconds",result.challenge().resendCooldownSeconds());
        } else problem.setProperty("deliveryError",result.deliveryError());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problem);
    }

    @PostMapping("/coach-activation/resend")
    ResponseEntity<?> resendCoach(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(sessions.resendCoach(request));
    }

    @PostMapping("/coach-activation/confirm")
    ResponseEntity<Void> confirmCoach(HttpServletRequest request, @Valid @RequestBody ResetPasswordRequest body) {
        sessions.confirmCoach(request, body);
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

    record CsrfView(String headerName, String token) {}
    record AuthenticatedAccount(String accountId, String displayName, String email, String phone, String role,
                                @JsonInclude(JsonInclude.Include.NON_NULL)
                                String branchId,
                                @JsonInclude(JsonInclude.Include.NON_NULL)
                                String staffBranchId) {}
}
