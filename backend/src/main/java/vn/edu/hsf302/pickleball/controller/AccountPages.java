package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.*;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import jakarta.servlet.http.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@HtmlPage
class AccountPages {
    private final SessionLogin auth;
    private final AccountService accounts;

    AccountPages(SessionLogin auth, AccountService accounts) {
        this.auth = auth;
        this.accounts = accounts;
    }

    @GetMapping({"/login", "/register", "/forgot-password", "/register/verify"})
    String form(HttpServletRequest request, Model m) {
        m.addAttribute("screen", request.getServletPath().isEmpty() ? request.getRequestURI() : request.getServletPath());
        return "auth/form";
    }

    @PostMapping("/login")
    Object login(@Valid @ModelAttribute SessionLogin.LoginRequest credentials, HttpServletRequest request,
                 HttpServletResponse response, Model m, RedirectAttributes flash) {
        try {
            var result = auth.login(credentials, request, response);
            if (result.authenticated() == null) {
                flash.addFlashAttribute("email",result.email());
                flash.addFlashAttribute("coach",result.coach());
                flash.addFlashAttribute("notice",result.deliveryError() == null ? "Kiểm tra email để lấy mã xác minh." : result.deliveryError());
                return go("/register/verify");
            }
            var user = (AccountPrincipal) result.authenticated().getPrincipal();
            String next = (String) request.getSession().getAttribute("nextBooking");
            request.getSession().removeAttribute("nextBooking");
            return go(switch (user.actor().role()) {
                case "admin", "staff" -> "/ops/dashboard";
                case "coach" -> "/coach";
                default -> next == null ? "/" : next;
            });
        } catch (org.springframework.security.core.AuthenticationException e) {
            m.addAttribute("screen", "/login");
            m.addAttribute("error", "Không thể đăng nhập. Vui lòng kiểm tra tài khoản và mật khẩu.");
            m.addAttribute("identifier", credentials.identifier());
            response.setStatus(401);
            return "auth/form";
        }
    }

    @PostMapping("/register")
    Object register(@Valid @ModelAttribute RegisterRequest form, RedirectAttributes flash) {
        accounts.registerCustomer(form);
        flash.addFlashAttribute("email", form.email());
        return go("/register/verify");
    }

    @PostMapping("/register/verify")
    Object verify(@Valid @ModelAttribute VerifyRegistrationRequest form, RedirectAttributes flash) {
        accounts.verifyRegistration(form);
        flash.addFlashAttribute("notice", "Xác minh thành công. Bạn có thể đăng nhập.");
        return go("/login");
    }

    @PostMapping("/register/resend")
    Object resend(@RequestParam String email, @RequestParam(defaultValue="false") boolean coach,
                  HttpServletRequest request, RedirectAttributes flash) {
        if (coach) auth.resendCoach(request);
        else accounts.resendOtp(new ResendOtpRequest(email, "registration"));
        flash.addFlashAttribute("email", email);
        flash.addFlashAttribute("coach", coach);
        flash.addFlashAttribute("notice", "Đã gửi lại mã xác minh.");
        return go("/register/verify");
    }

    @PostMapping("/forgot-password")
    Object forgot(@Valid @ModelAttribute ForgotPasswordRequest form, RedirectAttributes flash) {
        accounts.requestPasswordReset(form);
        flash.addFlashAttribute("email", form.email());
        flash.addFlashAttribute("notice", "Kiểm tra hộp thư để lấy mã xác minh.");
        return go("/forgot-password");
    }

    @PostMapping("/forgot-password/confirm")
    Object reset(@Valid @ModelAttribute ResetPasswordRequest form, @RequestParam(defaultValue="false") boolean coach,
                 HttpServletRequest request, RedirectAttributes flash) {
        if (coach) auth.confirmCoach(request, form);
        else accounts.resetPassword(form);
        flash.addFlashAttribute("notice", "Đã lưu mật khẩu mới.");
        return go("/login");
    }

    @GetMapping({"/profile", "/admin/profile"})
    String profile(@AuthenticationPrincipal AccountPrincipal p, Model m) {
        m.addAttribute("email", p.email());
        m.addAttribute("phone", p.phone());
        m.addAttribute("branchId", p.staffBranchId());
        return "auth/profile";
    }

}
