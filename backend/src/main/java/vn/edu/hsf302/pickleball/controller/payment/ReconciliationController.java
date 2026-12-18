package vn.edu.hsf302.pickleball.controller.payment;

import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;
import vn.edu.hsf302.pickleball.service.payment.PaymentService;

/** UC-027 reconciliation list (Admin). Recheck needs a provider adapter and is not exposed yet. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/admin/reconciliation")
class ReconciliationController {
    private final PaymentService payments;

    ReconciliationController(PaymentService payments) {
        this.payments = payments;
    }

    @GetMapping
    PageView<ReconciliationView> list(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return payments.listReconciliation(principal.actor(), page(page, size));
    }
}
