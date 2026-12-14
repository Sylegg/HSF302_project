package vn.edu.hsf302.pickleball.controller.payment;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.service.booking.BookingRetry;
import vn.edu.hsf302.pickleball.service.payment.OnlineCheckout;
import vn.edu.hsf302.pickleball.service.payment.Vnpay;
import vn.edu.hsf302.pickleball.service.payment.Refunds;

@RestController
@RequestMapping("/api/v1")
class CheckoutController {
    private final OnlineCheckout checkout;
    private final Vnpay gateway;
    private final BookingRetry retry;
    private final Refunds refunds;

    CheckoutController(OnlineCheckout checkout, Vnpay gateway, BookingRetry retry, Refunds refunds) {
        this.refunds = refunds;
        this.checkout = checkout;
        this.gateway = gateway;
        this.retry = retry;
    }

    @GetMapping("/admin/refunds")
    java.util.List<Refunds.Refund> refunds(@AuthenticationPrincipal AccountPrincipal account) {
        return refunds.list(account.actor());
    }

    @PostMapping("/admin/refunds/{id}/approve")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void approve(@AuthenticationPrincipal AccountPrincipal account, @PathVariable long id) {
        refunds.approve(account.actor(), id);
    }

    record Partial(java.math.BigDecimal amount) {}

    @PostMapping("/admin/refunds/{id}/partial")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void partial(@AuthenticationPrincipal AccountPrincipal account, @PathVariable long id, @RequestBody Partial body) {
        refunds.referPartial(account.actor(), id, body.amount());
    }

    record Evidence(String evidenceRef) {}

    @PostMapping("/admin/refunds/{id}/record-result")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void record(@AuthenticationPrincipal AccountPrincipal account, @PathVariable long id, @RequestBody Evidence evidence) {
        refunds.record(account.actor(), id, evidence.evidenceRef());
    }

    @PostMapping("/ops/branches/{branch}/orders/{order}/collections")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void collect(@AuthenticationPrincipal AccountPrincipal account, @PathVariable long branch,
                 @PathVariable long order,
                 @RequestBody vn.edu.hsf302.pickleball.dto.booking.BookingApi.CollectionRequest body) {
        checkout.collectServices(account.actor(), branch, order, body);
    }

    record Start(String requestReference) {}

    @GetMapping("/payments/vnpay/config")
    Map<String,Boolean> config() {
        return Map.of("enabled", gateway.enabled());
    }

    @PostMapping("/orders/{orderId}/payment-attempts")
    Map<String,String> start(@AuthenticationPrincipal AccountPrincipal account, @PathVariable long orderId,
                             @RequestBody Start payload, HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        return Map.of("redirectUrl", retry.run(() ->
                checkout.start(account.actor(), orderId, payload.requestReference(), ip)));
    }

    @GetMapping("/payments/vnpay/ipn")
    Map<String,String> ipn(@RequestParam Map<String,String> params, HttpServletRequest request) {
        if (request.getParameterMap().values().stream().anyMatch(values -> values.length != 1)) {
            return Map.of("RspCode", "97", "Message", "Duplicate parameters");
        }
        return retry.run(() -> checkout.notifyPayment(params));
    }
}
