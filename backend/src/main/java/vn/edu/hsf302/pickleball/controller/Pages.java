package vn.edu.hsf302.pickleball.controller;

import java.time.*;
import java.util.UUID;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.view.RedirectView;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;

@ControllerAdvice(annotations = HtmlPage.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class Pages {
    public static LocalDate today() { return LocalDate.now(VenueSlot.ZONE); }

    public static Actor visitor(AccountPrincipal principal) {
        return principal == null ? new Actor(0L, "customer", null) : principal.actor();
    }

    public static long branch(AccountPrincipal principal, Long requested) {
        Long assigned = principal.staffBranchId();
        if ("staff".equals(principal.actor().role())) {
            if (assigned == null || (requested != null && !assigned.equals(requested)))
                throw ContractException.forbidden("Bạn không phụ trách chi nhánh này.");
            return assigned;
        }
        if (requested == null || requested <= 0) throw ContractException.validation("Vui lòng chọn chi nhánh.");
        return requested;
    }

    // Never append the form/model (including credentials and OTP) to a redirect URL.
    public static RedirectView go(String path) {
        var result = new RedirectView(path, true, false, false);
        result.setStatusCode(HttpStatus.SEE_OTHER);
        return result;
    }

    @InitBinder
    void bind(org.springframework.web.bind.WebDataBinder binder) {
        // Immutable form records use constructor binding only. Preserve whitespace in credentials.
        binder.setDeclarativeBinding(true);
        for (String field : new String[]{"guestPhone", "description", "guestName", "evidenceRef"})
            binder.registerCustomEditor(String.class, field, new org.springframework.beans.propertyeditors.StringTrimmerEditor(true));
    }

    @ModelAttribute
    void layout(@AuthenticationPrincipal AccountPrincipal principal, Model model, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        model.addAttribute("role", principal == null ? "guest" : principal.actor().role());
        model.addAttribute("displayName", principal == null ? "" : principal.displayName());
        if (principal != null && "customer".equals(principal.actor().role()))
            model.addAttribute("customerCode",principal.accountId());
        model.addAttribute("today", today());
        model.addAttribute("through", today().plusDays(30));
        model.addAttribute("requestKey", UUID.randomUUID().toString());
    }

    @ExceptionHandler({ContractException.class, AccessDeniedException.class, org.springframework.validation.BindException.class,
            org.springframework.web.bind.MissingServletRequestParameterException.class,
            org.springframework.beans.TypeMismatchException.class, DateTimeException.class, NumberFormatException.class})
    String problem(Exception ex, Model model, HttpServletResponse response) {
        int status = 400;
        String message = "Thông tin chưa hợp lệ. Kiểm tra lại ngày, giờ và các mục bắt buộc.";
        if (ex instanceof ContractException error) {
            status = error.status().value();
            message = error.getMessage();
        } else if (ex instanceof AccessDeniedException) {
            status = 403;
            message = "Bạn không có quyền thực hiện thao tác này.";
        } else if (ex instanceof org.springframework.validation.BindException error
                && error.getFieldError() != null && !error.getFieldError().isBindingFailure()) {
            message = error.getFieldError().getDefaultMessage();
        }
        response.setStatus(status);
        model.addAttribute("message", message);
        return "problem";
    }
}
