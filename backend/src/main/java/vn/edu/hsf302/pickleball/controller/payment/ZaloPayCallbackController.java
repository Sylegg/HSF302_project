package vn.edu.hsf302.pickleball.controller.payment;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.ResponseBody;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;
import vn.edu.hsf302.pickleball.service.payment.PaymentSettlement.NoticeResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;

/**
 * ZaloPay IPN. Anonymous and without CSRF (PaymentIntegrationSecurity). Trust comes only from the key2 mac.
 * A handled notice, including a duplicate, answers return_code 1 so ZaloPay stops retrying. A temporary failure
 * answers 2.
 */
/* Webhook máy chủ-tới-máy chủ: cổng thanh toán đọc mã phản hồi trong body nên phương thức dùng @ResponseBody. */
@Controller
@RequestMapping("/payment/zalopay")
class ZaloPayCallbackController {
    private static final Logger LOG = LoggerFactory.getLogger(ZaloPayCallbackController.class);

    private final ZaloPayGateway gateway;
    private final OnlinePaymentService payments;

    ZaloPayCallbackController(ZaloPayGateway gateway, OnlinePaymentService payments) {
        this.gateway = gateway;
        this.payments = payments;
    }

    @ResponseBody
    @PostMapping("/callback")
    ResponseEntity<Map<String, Object>> callback(@RequestBody Map<String, Object> body) {
        String data = body.get("data") instanceof String value ? value : null;
        String mac = body.get("mac") instanceof String value ? value : null;
        Integer type = body.get("type") instanceof Number value ? value.intValue() : null;
        try {
            var verdict = gateway.readCallback(data, mac, type);
            if (!verdict.authentic()) return ResponseEntity.ok(reply(-1, "mac not equal"));
            if (verdict.notice() != null) {
                NoticeResult result = payments.applyVerified(verdict.notice());
                if (result == NoticeResult.IGNORED) return ResponseEntity.ok(reply(2, "temporary error"));
            }
            return ResponseEntity.ok(reply(1, "success"));
        } catch (RuntimeException error) {
            LOG.warn("ZaloPay callback failed: {}", error.getMessage());
            return ResponseEntity.ok(reply(2, "temporary error"));
        }
    }

    private static Map<String, Object> reply(int code, String message) {
        return Map.of("return_code", code, "return_message", message);
    }
}
