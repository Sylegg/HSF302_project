package vn.edu.hsf302.pickleball.service.payment.gateway;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** ZaloPay API v2 HMAC-SHA256. Create and query use key1; the callback is checked with key2. */
public final class ZaloPaySigner {
    private ZaloPaySigner() {}

    /** {@code app_id|app_trans_id|app_user|amount|app_time|embed_data|item}, lowercase hex. */
    public static String createMac(String key1, int appId, String appTransId, String appUser, long amount,
                                   long appTime, String embedData, String item) {
        return hmacSha256(key1, appId + "|" + appTransId + "|" + appUser + "|" + amount + "|" + appTime
                + "|" + embedData + "|" + item);
    }

    /** {@code app_id|app_trans_id|key1}, lowercase hex. */
    public static String queryMac(String key1, int appId, String appTransId) {
        return hmacSha256(key1, appId + "|" + appTransId + "|" + key1);
    }

    /** HMAC-SHA256 of the raw callback {@code data} string. */
    public static String callbackMac(String key2, String data) {
        return hmacSha256(key2, data == null ? "" : data);
    }

    public static boolean verifyCallbackMac(String key2, String data, String received) {
        if (data == null || received == null || received.isBlank()) return false;
        return sameMac(callbackMac(key2, data), received);
    }

    public static boolean sameMac(String expected, String received) {
        if (expected == null || received == null) return false;
        byte[] left = expected.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII);
        byte[] right = received.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII);
        return MessageDigest.isEqual(left, right);
    }

    public static String hmacSha256(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException error) {
            throw new IllegalStateException("HmacSHA256 is unavailable", error);
        }
    }
}
