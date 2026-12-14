package vn.edu.hsf302.pickleball.service.payment.gateway;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** VNPay 2.1.0 signing: HMAC-SHA512 over the sorted, URL-encoded (US-ASCII) vnp_ parameters. */
public final class VnPaySigner {
    private VnPaySigner() {}

    public static String hmacSha512(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException error) {
            throw new IllegalStateException("HmacSHA512 is unavailable", error);
        }
    }

    /** key=value pairs sorted by key with empty values dropped; the same string is signed and sent. */
    public static String canonicalQuery(Map<String, String> params) {
        return new TreeMap<>(params).entrySet().stream()
                .filter(entry -> entry.getValue() != null && !entry.getValue().isEmpty())
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
    }

    public static String signedQuery(String secret, Map<String, String> params) {
        String query = canonicalQuery(params);
        return query + "&vnp_SecureHash=" + hmacSha512(secret, query);
    }

    /** Checks vnp_SecureHash over every vnp_ parameter except the hash fields, in constant time. */
    public static boolean verify(String secret, Map<String, String> params) {
        String received = params.get("vnp_SecureHash");
        if (received == null || received.isBlank()) return false;
        var signed = new TreeMap<String, String>();
        params.forEach((key, value) -> {
            if (key.startsWith("vnp_") && !key.equals("vnp_SecureHash") && !key.equals("vnp_SecureHashType")) {
                signed.put(key, value);
            }
        });
        return sameHash(hmacSha512(secret, canonicalQuery(signed)), received);
    }

    public static boolean sameHash(String expected, String received) {
        if (received == null) return false;
        return MessageDigest.isEqual(expected.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.US_ASCII),
                received.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.US_ASCII);
    }
}
