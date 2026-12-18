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
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.ManualConversion;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Pickup;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.service.payment.RefundService;

/** UC-028 refund requests and Admin processing. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class RefundController {
    private final RefundService refunds;

    RefundController(RefundService refunds) {
        this.refunds = refunds;
    }

    @GetMapping("/orders/me/{orderId}/refunds")
    java.util.List<RefundView> mine(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                   @PathVariable long orderId) {
        return refunds.mine(principal.actor(), orderId);
    }

    @PostMapping("/orders/me/{orderId}/refunds")
    ResponseEntity<RefundView> requestMine(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                           @PathVariable long orderId, @RequestBody RefundRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(refunds.requestMine(principal.actor(), orderId, request));
    }

    @GetMapping("/orders/{orderId}/refund-pickup")
    Pickup pickup(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                  @PathVariable long orderId) {
        return refunds.pickup(principal.actor(), orderId);
    }

    @PostMapping("/orders/me/{orderId}/refunds/{refundId}/payout")
    RefundView choose(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                      @PathVariable long orderId, @PathVariable long refundId, @RequestBody Payout payout) {
        return refunds.choose(principal.actor(), orderId, refundId, payout);
    }

    @GetMapping("/admin/refunds/{refundId}/recipient")
    ResponseEntity<Payout> recipient(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                     @PathVariable long refundId) {
        return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
                .body(refunds.recipient(principal.actor(), refundId));
    }

    @GetMapping("/admin/refunds")
    PageView<RefundView> list(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                              @RequestParam(defaultValue = "0") int page,
                              @RequestParam(defaultValue = "20") int size) {
        return refunds.list(principal.actor(), page(page, size));
    }

    @PostMapping("/admin/orders/{orderId}/refunds")
    ResponseEntity<RefundView> request(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                       @PathVariable long orderId, @RequestBody RefundRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(refunds.request(principal.actor(), orderId, request));
    }

    @PostMapping("/admin/refunds/{refundId}/approve")
    RefundView approve(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @PathVariable long refundId) {
        return refunds.approve(principal.actor(), refundId);
    }

    @PostMapping("/admin/refunds/{refundId}/reject")
    RefundView reject(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                      @PathVariable long refundId, @RequestBody RefundResultRequest request) {
        return refunds.reject(principal.actor(), refundId, request);
    }

    @PostMapping("/admin/refunds/{refundId}/convert-manual")
    RefundView convert(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @PathVariable long refundId, @RequestBody ManualConversion request) {
        return refunds.convert(principal.actor(), refundId, request);
    }

    @PostMapping("/admin/refunds/{refundId}/record-result")
    RefundView recordResult(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable long refundId, @RequestBody(required = false) RefundResultRequest request) {
        return refunds.recordResult(principal.actor(), refundId, request);
    }

    @GetMapping("/ops/branches/{branchId}/refunds")
    PageView<RefundView> listBranch(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                    @PathVariable long branchId,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size) {
        return refunds.listBranch(principal.actor(), branchId, page(page, size));
    }

    @PostMapping("/ops/branches/{branchId}/refunds/{refundId}/confirm-cash")
    RefundView confirmCash(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                           @PathVariable long branchId, @PathVariable long refundId) {
        return refunds.confirmCash(principal.actor(), branchId, refundId);
    }

    @PostMapping("/ops/branches/{branchId}/refunds/{refundId}/reject")
    RefundView rejectCash(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                          @PathVariable long branchId, @PathVariable long refundId,
                          @RequestBody RefundResultRequest request) {
        return refunds.rejectCash(principal.actor(), branchId, refundId, request);
    }
}
