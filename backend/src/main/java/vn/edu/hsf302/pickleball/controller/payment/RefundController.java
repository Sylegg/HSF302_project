package vn.edu.hsf302.pickleball.controller.payment;

import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.service.payment.RefundService;

/** UC-028 refunds (Admin). */
@RestController
@RequestMapping("/api/v1/admin")
class RefundController {
    private final RefundService refunds;

    RefundController(RefundService refunds) {
        this.refunds = refunds;
    }

    @GetMapping("/refunds")
    PageView<RefundView> list(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                              @RequestParam(defaultValue = "0") int page,
                              @RequestParam(defaultValue = "20") int size) {
        return refunds.list(principal.actor(), page(page, size));
    }

    @PostMapping("/orders/{orderId}/refunds")
    ResponseEntity<RefundView> request(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                       @PathVariable long orderId, @RequestBody RefundRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(refunds.request(principal.actor(), orderId, request));
    }

    @PostMapping("/refunds/{refundId}/approve")
    RefundView approve(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @PathVariable long refundId) {
        return refunds.approve(principal.actor(), refundId);
    }

    @PostMapping("/refunds/{refundId}/reject")
    RefundView reject(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                      @PathVariable long refundId, @RequestBody RefundResultRequest request) {
        return refunds.reject(principal.actor(), refundId, request);
    }

    @PostMapping("/refunds/{refundId}/record-result")
    RefundView recordResult(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable long refundId, @RequestBody(required = false) RefundResultRequest request) {
        return refunds.recordResult(principal.actor(), refundId, request);
    }
}
