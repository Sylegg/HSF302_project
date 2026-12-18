package vn.edu.hsf302.pickleball.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Locale;
import java.util.Objects;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.LogoutFilter;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.edu.hsf302.pickleball.controller.ProblemResponses;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;

@Configuration
public class SecurityConfiguration {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new Utf8SafeBcryptPasswordEncoder();
    }

    @Bean
    UserDetailsService accountUsers(AccountRepository accounts) {
        return identifier -> {
            var normalized = identifier.strip();
            return accounts.findByPhone(normalized)
                    .or(() -> accounts.findByEmail(normalized.toLowerCase(Locale.ROOT)))
                    .filter(account -> !"coach".equals(account.getRole()) || accounts.activeCoach(account.getCoachId()) == 1)
                    .map(AccountPrincipal::new)
                    .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
        };
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService accountUsers, PasswordEncoder passwords) {
        var provider = new DaoAuthenticationProvider(accountUsers);
        provider.setPasswordEncoder(passwords);
        return new ProviderManager(provider);
    }

    @Bean
    SecurityContextRepository securityContexts() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    HttpSessionCsrfTokenRepository csrfTokens() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SessionAuthenticationStrategy sessionAuthenticationStrategy(HttpSessionCsrfTokenRepository csrfTokens) {
        return new CompositeSessionAuthenticationStrategy(java.util.List.of(
                new ChangeSessionIdAuthenticationStrategy(), new CsrfAuthenticationStrategy(csrfTokens)));
    }

    @Bean
    SecurityFilterChain webSecurity(HttpSecurity http, AccountRepository accounts, ObjectMapper json,
                                    SecurityContextRepository contexts, HttpSessionCsrfTokenRepository csrfTokens) throws Exception {
        var routes = PathPatternRequestMatcher.withDefaults();
        return http
                .securityContext(security -> security.securityContextRepository(contexts))
                .requestCache(AbstractHttpConfigurer::disable)
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens))
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/", "/login", "/register", "/register/verify",
                                "/forgot-password", "/rules", "/availability", "/tournaments", "/tournaments/*",
                                "/payment/result", "/chat", "/css/**", "/js/**", "/images/**", "/favicon.ico").permitAll()
                        .requestMatchers(HttpMethod.POST, "/login", "/register", "/register/verify",
                                "/register/resend", "/forgot-password", "/forgot-password/confirm",
                                "/availability/select", "/chat").permitAll()
                        .requestMatchers("/admin/services").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/admin/**").hasRole("ADMIN")
                        .requestMatchers("/ops/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/coach", "/coach/**").hasRole("COACH")
                        .requestMatchers("/bookings/**", "/recurring/**", "/orders/**", "/loyalty/**",
                                "/tournaments/*/teams").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.GET, "/api/v1/auth/csrf", "/api/v1/foundation/summary",
                                "/api/v1/coach-avatars/*", "/api/v1/rules", "/api/v1/branches", "/api/v1/branches/*/court-types",
                                "/api/v1/branches/*/bookable-coaches", "/api/v1/booking-offers",
                                "/api/v1/branches/*/availability", "/api/v1/tournaments", "/api/v1/tournaments/*",
                                "/api/v1/uploads/services/*")
                        .permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings/selections",
                                "/api/v1/auth/coach-activation/confirm", "/api/v1/auth/coach-activation/resend",
                                "/api/v1/auth/login", "/api/v1/auth/register",
                                "/api/v1/auth/register/verify", "/api/v1/auth/otp/resend",
                                "/api/v1/auth/password-reset/request", "/api/v1/auth/password-reset/confirm",
                                "/api/v1/ai/chat")
                        .permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers(routes.matcher("/api/v1/ops/branches/{branchId}/**"))
                        .access((authentication, request) -> {
                            if (!(authentication.get().getPrincipal() instanceof AccountPrincipal account)) {
                                return new AuthorizationDecision(false);
                            }
                            var actor = account.actor();
                            boolean inScope = "staff".equals(actor.role()) && actor.staffBranchId() != null
                                    && actor.staffBranchId().toString().equals(request.getVariables().get("branchId"));
                            return new AuthorizationDecision("admin".equals(actor.role()) || inScope);
                        })
                        .requestMatchers("/api/v1/ops/**").denyAll()
                        .requestMatchers("/api/v1/auth/me").authenticated()
                        .requestMatchers("/api/v1/coach/**").hasRole("COACH")
                        .anyRequest().hasAnyRole("ADMIN", "STAFF", "CUSTOMER"))
                .logout(logout -> logout.logoutRequestMatcher(new org.springframework.security.web.util.matcher.OrRequestMatcher(
                                routes.matcher(HttpMethod.POST, "/logout"), routes.matcher(HttpMethod.POST, "/api/v1/auth/logout")))
                        .logoutSuccessHandler((request, response, authentication) -> {
                            if (request.getServletPath().equals("/logout") || request.getRequestURI().equals("/logout"))
                                response.sendRedirect(request.getContextPath() + "/");
                            else response.setStatus(HttpStatus.NO_CONTENT.value());
                        }))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, failure) -> {
                            if (routes.matcher("/api/**").matches(request))
                                ProblemResponses.write(json, response, HttpStatus.UNAUTHORIZED,
                                        "AUTH_REQUIRED", "Bạn cần đăng nhập.");
                            else response.sendRedirect(request.getContextPath() + "/login");
                        })
                        .accessDeniedHandler((request, response, failure) -> {
                            if (routes.matcher("/api/**").matches(request))
                                ProblemResponses.write(json, response, HttpStatus.FORBIDDEN,
                                        "FORBIDDEN", "Yêu cầu không được phép.");
                            else response.sendError(HttpStatus.FORBIDDEN.value());
                        }))
                .addFilterBefore(new CurrentAccountFilter(accounts, json), LogoutFilter.class)
                .build();
    }

    private static final class CurrentAccountFilter extends OncePerRequestFilter {
        private final AccountRepository accounts;
        private final ObjectMapper json;

        private CurrentAccountFilter(AccountRepository accounts, ObjectMapper json) {
            this.accounts = accounts;
            this.json = json;
        }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                throws IOException, ServletException {
            var authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication != null && authentication.getPrincipal() instanceof AccountPrincipal principal) {
                boolean valid;
                try {
                    valid = accounts.findById(principal.accountId()).filter(account ->
                            account.isActive()
                            && (!"coach".equals(account.getRole()) || (Objects.equals(account.getCoachId(), principal.coachId())
                                && principal.currentCoachCredential(account) && accounts.activeCoach(account.getCoachId()) == 1))
                            && Objects.equals(account.getPhone(), principal.getUsername())
                            && Objects.equals(account.getStaffBranchId(), principal.staffBranchId())
                            && authentication.getAuthorities().stream().anyMatch(authority ->
                                    authority.getAuthority().equals("ROLE_" + account.getRole().toUpperCase(Locale.ROOT))))
                            .isPresent();
                } catch (DataAccessException unavailable) {
                    ProblemResponses.write(json, response, HttpStatus.SERVICE_UNAVAILABLE,
                            "TEMPORARILY_UNAVAILABLE", "Không thể kiểm tra phiên lúc này.");
                    return;
                }
                if (!valid) {
                    new SecurityContextLogoutHandler().logout(request, response, authentication);
                }
            }
            chain.doFilter(request, response);
        }
    }
}
