package vn.edu.hsf302.pickleball.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.OtpChallengeView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.ResetPasswordRequest;
import vn.edu.hsf302.pickleball.service.account.AccountService.CoachActivation;
import vn.edu.hsf302.pickleball.service.account.AccountService;

/** Authentication, session rotation and pending-account verification shared by the web entry points. */
@Component
class SessionLogin {
    private static final String COACH_ACTIVATION = CoachActivation.class.getName();

    private final AuthenticationManager authenticationManager;
    private final UserDetailsService accountUsers;
    private final PasswordEncoder passwords;
    private final AccountService accountService;
    private final SessionAuthenticationStrategy sessionStrategy;
    private final SecurityContextRepository contexts;

    SessionLogin(AuthenticationManager authenticationManager, SessionAuthenticationStrategy sessionStrategy,
                   SecurityContextRepository contexts,
                   UserDetailsService accountUsers, PasswordEncoder passwords, AccountService accountService) {
        this.accountUsers = accountUsers;
        this.passwords = passwords;
        this.accountService = accountService;
        this.authenticationManager = authenticationManager;
        this.sessionStrategy = sessionStrategy;
        this.contexts = contexts;
    }

    public record LoginRequest(
            @NotBlank(message = "Nhập số điện thoại hoặc email.")
            @Size(max = 254, message = "Định danh đăng nhập quá dài.") String identifier,
            @NotBlank(message = "Mật khẩu không được để trống.")
            @Size(max = 255, message = "Mật khẩu đăng nhập quá dài.") String password
    ) {
        public LoginRequest {
            if (identifier != null) {
                identifier = identifier.trim();
                if (identifier.contains("@")) identifier = identifier.toLowerCase(java.util.Locale.ROOT);
            }
        }
    }

    record Result(Authentication authenticated, String email, boolean coach, OtpChallengeView challenge, String deliveryError) {}

    Result login(LoginRequest login, HttpServletRequest request,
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
        return new Result(authentication,null,false,null,null);
    }

    private Result requestVerification(LoginRequest login, HttpServletRequest request) {
        // Spring checks the disabled flag before checking credentials.
        var user = (AccountPrincipal) accountUsers.loadUserByUsername(login.identifier());
        if (user.isEnabled() || !user.isAccountNonLocked() || !passwords.matches(login.password(), user.getPassword())) {
            throw new BadCredentialsException("Invalid credentials");
        }
        if (user.coachId() != null) {
            var session = request.getSession();
            request.changeSessionId();
            session.setAttribute(COACH_ACTIVATION, new CoachActivation(user.accountId(), user.email(),
                    AccountPrincipal.fingerprint(user.getPassword())));
        }
        try {
            var otp = accountService.sendLoginOtp(user.accountId(), user.email(), user.getPassword());
            return new Result(null,user.email(),user.coachId() != null,otp,null);
        } catch (ContractException error) {
            return new Result(null,user.email(),user.coachId() != null,null,error.getMessage());
        }
    }

    private CoachActivation activation(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null && session.getAttribute(COACH_ACTIVATION) instanceof CoachActivation pending) {
            return pending;
        }
        throw ContractException.forbidden("Phiên xác minh đã hết hạn. Hãy đăng nhập lại bằng mật khẩu tạm.");
    }

    OtpChallengeView resendCoach(HttpServletRequest request) {
        return accountService.resendCoachOtp(activation(request));
    }

    void confirmCoach(HttpServletRequest request, ResetPasswordRequest body) {
        accountService.completeCoachActivation(activation(request), body);
        request.getSession().removeAttribute(COACH_ACTIVATION);
    }
}
