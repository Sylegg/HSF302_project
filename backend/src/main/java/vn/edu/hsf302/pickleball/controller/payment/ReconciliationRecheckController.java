package vn.edu.hsf302.pickleball.controller.payment;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;

/** UC-027 recheck of a receipt waiting in reconciliation against the provider (Admin). */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/admin/reconciliation")
class ReconciliationRecheckController {
    private final OnlinePaymentService payments;

    ReconciliationRecheckController(OnlinePaymentService payments) {
        this.payments = payments;
    }

    @PostMapping("/{transactionId}/recheck")
    ReconciliationView recheck(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                               @PathVariable long transactionId) {
        return payments.recheck(principal.actor(), transactionId);
    }
}
