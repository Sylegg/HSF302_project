package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

@Component
public class Vnpay {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private final String terminal;
    private final String secret;
    private final String frontend;

    public Vnpay(@Value("${VNPAY_TMN_CODE:}") String terminal,
                 @Value("${VNPAY_HASH_SECRET:}") String secret,
                 @Value("${VNPAY_FRONTEND_URL:http://localhost:5173}") String frontend) {
        this.terminal = terminal.strip();
        this.secret = secret.strip();
        this.frontend = frontend.replaceAll("/+$", "");
    }

    public boolean enabled() {
        return !terminal.isBlank() && !secret.isBlank();
    }

    private static String local(LocalDateTime utc) {
        return utc.atOffset(ZoneOffset.UTC).atZoneSameInstant(VenueSlot.ZONE).format(DATE);
    }

    private static String canonical(Map<String, String> params) {
        return new TreeMap<>(params).entrySet().stream()
                .filter(e -> e.getKey().startsWith("vnp_") && !e.getKey().equals("vnp_SecureHash")
                        && !e.getKey().equals("vnp_SecureHashType") && !e.getValue().isEmpty())
                .map(e -> e.getKey() + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
    }

    private byte[] signature(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public boolean verified(Map<String, String> params) {
        String hash = params.getOrDefault("vnp_SecureHash", "");
        if (!enabled() || !terminal.equals(params.get("vnp_TmnCode")) || !hash.matches("[a-fA-F0-9]{128}")) return false;
        return MessageDigest.isEqual(signature(canonical(params)), HexFormat.of().parseHex(hash));
    }

    public String url(String reference, long booking, BigDecimal amount, String ip,
                      LocalDateTime now, LocalDateTime deadline) {
        if (!enabled()) throw new IllegalStateException("VNPay disabled");
        Map<String,String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", terminal);
        params.put("vnp_Amount", amount.movePointRight(2).toBigIntegerExact().toString());
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", reference);
        params.put("vnp_OrderInfo", "Thanh toan san " + booking);
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_IpAddr", ip);
        params.put("vnp_CreateDate", local(now));
        params.put("vnp_ExpireDate", local(deadline));
        params.put("vnp_ReturnUrl", frontend + "/bookings/" + booking);
        String query = canonical(params);
        return "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?" + query
                + "&vnp_SecureHash=" + HexFormat.of().formatHex(signature(query));
    }
}
