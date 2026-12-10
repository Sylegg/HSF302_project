package vn.edu.hsf302.pickleball.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Locale;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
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

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {
    private final AuthenticationManager authenticationManager;
    private final SessionAuthenticationStrategy sessionStrategy;
    private final SecurityContextRepository contexts;
    private final Environment environment;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    AuthController(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
            SecurityContextRepository contexts, Environment environment,
            JdbcTemplate jdbc, PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.sessionStrategy = sessionStrategy;
        this.contexts = contexts;
        this.environment = environment;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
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

    @PostMapping(path = "/register", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<?> register(@Valid @RequestBody RegisterRequest req) {
        String email = req.email().strip().toLowerCase(Locale.ROOT);
        String phone = req.phone().replaceAll("\\s+", "");
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.account WHERE email_normalized = ? OR phone_normalized = ?",
                Integer.class, email, phone);
        if (existing != null && existing > 0) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.CONFLICT, "Email hoặc số điện thoại này đã được đăng ký.");
            problem.setTitle("Tài khoản đã tồn tại");
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .body(problem);
        }
        String hash = passwordEncoder.encode(req.password());
        jdbc.update("""
                INSERT dbo.account (role, staff_branch_id, phone_normalized, email_normalized,
                                    password_hash, account_status, email_verified_at)
                VALUES ('customer', NULL, ?, ?, ?, 'active', SYSUTCDATETIME())
                """, phone, email, hash);
        return ResponseEntity.status(HttpStatus.CREATED).body(new RegisterResponse(email, phone));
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
    record RegisterRequest(
            @NotBlank @Size(max = 32) String phone,
            @NotBlank @Size(max = 254) String email,
            @NotBlank @Size(min = 6, max = 72) String password) {}
    record RegisterResponse(String email, String phone) {}
    record CsrfView(String headerName, String token) {}
    record AuthenticatedAccount(String accountId, String role,
            @JsonInclude(JsonInclude.Include.NON_NULL)
            String staffBranchId) {}
}
