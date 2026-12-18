package vn.edu.hsf302.pickleball.controller.payment;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.CacheControl;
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
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentAttemptRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStartView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStatusView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.VenueCollectionRequest;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;
import vn.edu.hsf302.pickleball.service.payment.PaymentCollectionService;
import vn.edu.hsf302.pickleball.service.payment.ZaloPayCheckoutService;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;

/** UC-025 (Customer online payment) and UC-026 (collection at the venue by Staff/Admin). */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class PaymentController {
    private final PaymentCollectionService payments;
    private final OnlinePaymentService online;
    private final PaymentGateway gateway;
    private final ZaloPayGateway zaloPay;
    private final ZaloPayCheckoutService zaloPayCheckout;

    PaymentController(PaymentCollectionService payments, OnlinePaymentService online, PaymentGateway gateway,
                      ZaloPayGateway zaloPay, ZaloPayCheckoutService zaloPayCheckout) {
        this.payments = payments;
        this.online = online;
        this.gateway = gateway;
        this.zaloPay = zaloPay;
        this.zaloPayCheckout = zaloPayCheckout;
    }

    /** Tells the booking form whether online checkout can start. Authentication is still required. */
    @GetMapping("/payments/vnpay/config")
    Map<String, Boolean> vnpayConfig() {
        return Map.of("enabled", gateway.enabled());
    }

    /** True only when the ZaloPay sandbox app id, both keys and the callback/redirect URLs are set. */
    @GetMapping("/payments/zalopay/config")
    Map<String, Boolean> zaloPayConfig() {
        return Map.of("enabled", zaloPay.enabled());
    }

    /** 201 for a new attempt, 200 when the same requestReference is sent again. */
    @PostMapping("/orders/{orderId}/payment-attempts")
    ResponseEntity<PaymentStartView> start(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                           @PathVariable long orderId, @RequestBody PaymentAttemptRequest request,
                                           HttpServletRequest http) {
        var started = payments.startOnline(principal.actor(), orderId, request, http.getRemoteAddr());
        return ResponseEntity.status(started.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .cacheControl(CacheControl.noStore()).body(started.view());
    }

    /** 201 for a new ZaloPay attempt, 200 when the same request or a live ZaloPay attempt is reused. */
    @PostMapping("/orders/{orderId}/zalopay-payment-attempts")
    ResponseEntity<PaymentStartView> startZaloPay(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                                  @PathVariable long orderId, @RequestBody PaymentAttemptRequest request) {
        var started = zaloPayCheckout.start(principal.actor(), orderId, request);
        return ResponseEntity.status(started.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .cacheControl(CacheControl.noStore()).body(started.view());
    }

    @GetMapping("/orders/{orderId}/payment-status")
    ResponseEntity<PaymentStatusView> status(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                             @PathVariable long orderId,
                                             @RequestParam(name = "sync", defaultValue = "false") boolean sync) {
        if (sync) refreshFromProvider(principal.actor(), null, orderId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(payments.readStatus(principal.actor(), null, orderId));
    }

    @GetMapping("/ops/branches/{branchId}/orders/{orderId}/payment-status")
    ResponseEntity<PaymentStatusView> branchStatus(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                                   @PathVariable long branchId, @PathVariable long orderId,
                                                   @RequestParam(name = "sync", defaultValue = "false") boolean sync) {
        if (sync) refreshFromProvider(principal.actor(), branchId, orderId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(payments.readStatus(principal.actor(), branchId, orderId));
    }

    @PostMapping("/ops/branches/{branchId}/orders/{orderId}/collections")
    ResponseEntity<PaymentStatusView> collect(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                              @PathVariable long branchId, @PathVariable long orderId,
                                              @RequestBody VenueCollectionRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(payments.recordVenueCollection(principal.actor(), branchId, orderId, request));
    }

    /** Authorize first, then ask VNPay. A gateway failure still leaves the ledger read available to the caller. */
    private void refreshFromProvider(Actor actor, Long branchId, long orderId) {
        payments.readStatus(actor, branchId, orderId);
        online.syncPending(orderId);
    }
}
