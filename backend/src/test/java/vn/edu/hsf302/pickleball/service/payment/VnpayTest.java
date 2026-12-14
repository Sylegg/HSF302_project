package vn.edu.hsf302.pickleball.service.payment;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class VnpayTest {
    private final Vnpay gateway = new Vnpay("TEST", "unit-test-only", "http://localhost:5173/");
    private final LocalDateTime now = LocalDateTime.of(2026, 12, 14, 16, 55);

    private Map<String,String> request() {
        var uri = URI.create(gateway.url("ref", 123, new BigDecimal("120000.0000"), "127.0.0.1",
                now, now.plusMinutes(15)));
        assertEquals("sandbox.vnpayment.vn", uri.getHost());
        var data = new HashMap<String,String>();
        for (String pair : uri.getRawQuery().split("&")) {
            var parts = pair.split("=", 2);
            data.put(parts[0], URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
        }
        return data;
    }

    @Test void signedRequestUsesVietNamTimeAndHundredthsOfDong() {
        var data = request();
        assertEquals("12000000", data.get("vnp_Amount"));
        assertEquals("20261214235500", data.get("vnp_CreateDate"));
        assertEquals("20261215001000", data.get("vnp_ExpireDate"));
        assertEquals("http://localhost:5173/bookings/123", data.get("vnp_ReturnUrl"));
        assertTrue(gateway.verified(data));
    }

    @Test void changedAmountOrInvalidSignatureFails() {
        var data = request();
        data.put("vnp_Amount", "100");
        assertFalse(gateway.verified(data));
        data.put("vnp_SecureHash","invalid");
        assertFalse(gateway.verified(data));
        assertFalse(new Vnpay("", "", "").enabled());
    }

    @Test void originalPaymentLinkCannotServeAsNotification() {
        var service = new OnlineCheckout(gateway, null, null, null, null);
        var data = request();
        assertEquals("99", service.notifyPayment(data).get("RspCode"));
        data.put("vnp_ResponseCode", "00");
        data.put("vnp_TransactionStatus", "00");
        assertEquals("97", service.notifyPayment(data).get("RspCode"));
    }
}
