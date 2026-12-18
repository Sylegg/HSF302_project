package vn.edu.hsf302.pickleball.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts;
    private final AuthenticationManager authenticationManager;
    private final SessionAuthenticationStrategy sessionStrategy;
    private final SecurityContextRepository contexts;

    AuthController(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
                   SecurityContextRepository contexts, vn.edu.hsf302.pickleball.repository.account.AccountRepository accounts) {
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
    ResponseEntity<AuthenticatedAccount> login(@Valid @RequestBody LoginRequest login, HttpServletRequest request,
                                               HttpServletResponse response) {
        var authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(login.identifier(), login.password()));
        sessionStrategy.onAuthentication(authentication, request, response);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return me(authentication);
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