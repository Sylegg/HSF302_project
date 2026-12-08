package vn.edu.hsf302.pickleball.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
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
import vn.edu.hsf302.pickleball.exception.ContractException;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final AuthenticationManager authenticationManager;
    private final SessionAuthenticationStrategy sessionStrategy;
    private final SecurityContextRepository contexts;
    private final Environment environment;

    AuthController(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
            SecurityContextRepository contexts, Environment environment) {
        this.authenticationManager = authenticationManager;
        this.sessionStrategy = sessionStrategy;
        this.contexts = contexts;
        this.environment = environment;
    }

    @GetMapping("/csrf")
    ResponseEntity<CsrfView> csrf(CsrfToken csrf) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new CsrfView(csrf.getHeaderName(), csrf.getToken()));
    }

    @PostMapping(path = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<AuthenticatedAccount> login(@Valid @RequestBody LoginRequest login, HttpServletRequest request,
            HttpServletResponse response) {
        if (!environment.acceptsProfiles(Profiles.of("dev"))) {
            throw ContractException.foundationLoginUnavailable();
        }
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
        var account = ((AccountPrincipal) authentication.getPrincipal()).actor();
        var branchId = account.staffBranchId();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new AuthenticatedAccount(Long.toString(account.accountId()), account.role(),
                        branchId == null ? null : branchId.toString()));
    }

    record LoginRequest(@NotBlank @Size(max = 254) String identifier, @NotBlank @Size(max = 255) String password) {}
    record CsrfView(String headerName, String token) {}
    record AuthenticatedAccount(String accountId, String role,
            @JsonInclude(JsonInclude.Include.NON_NULL)
            String staffBranchId) {}
}
