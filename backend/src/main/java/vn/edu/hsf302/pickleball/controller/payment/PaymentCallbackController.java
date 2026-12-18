package vn.edu.hsf302.pickleball.controller.payment;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.ResponseBody;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService.CallbackResult;

/**
 * Provider callback (VNPay IPN is a signed GET). Anonymous and without CSRF (PaymentIntegrationSecurity); trust
 * comes only from the provider signature. Only committed results are acknowledged; errors answer 99 so the
 * provider retries.
 */
/* Webhook máy chủ-tới-máy chủ: cổng thanh toán đọc mã phản hồi trong body nên phương thức dùng @ResponseBody. */
@Controller
@RequestMapping("/payment/callback")
class PaymentCallbackController {
    private static final Logger LOG = LoggerFactory.getLogger(PaymentCallbackController.class);
    private static final int MAX_PARAMS = 40;

    private final OnlinePaymentService payments;

    PaymentCallbackController(OnlinePaymentService payments) {
        this.payments = payments;
    }

    @ResponseBody
    @RequestMapping(value = "/{provider}", method = {RequestMethod.GET, RequestMethod.POST})
    ResponseEntity<Map<String, String>> callback(@PathVariable String provider, @RequestParam Map<String, String> params) {
        if (params.size() > MAX_PARAMS) return ResponseEntity.badRequest().body(reply("99", "Too many parameters"));
        try {
            CallbackResult result = payments.acceptCallback(provider, params);
            return switch (result) {
                case UNKNOWN_PROVIDER -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(reply("99", "Unknown provider"));
                case INVALID_SIGNATURE -> ResponseEntity.ok(reply("97", "Invalid Checksum"));
                case ATTEMPT_NOT_FOUND -> ResponseEntity.ok(reply("01", "Order not found"));
                case AMOUNT_MISMATCH -> ResponseEntity.ok(reply("04", "Invalid amount"));
                case DUPLICATE -> ResponseEntity.ok(reply("02", "Order already confirmed"));
                case APPLIED, RECONCILIATION_REQUIRED, FAILED_RECORDED -> ResponseEntity.ok(reply("00", "Confirm Success"));
            };
        } catch (RuntimeException error) {
            LOG.warn("Payment callback from {} failed: {}", provider, error.getMessage());
            return ResponseEntity.ok(reply("99", "Unknown error"));
        }
    }

    private static Map<String, String> reply(String code, String message) {
        return Map.of("RspCode", code, "Message", message);
    }
}
