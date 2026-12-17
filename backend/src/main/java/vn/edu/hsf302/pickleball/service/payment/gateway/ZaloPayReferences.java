package vn.edu.hsf302.pickleball.service.payment.gateway;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import java.util.regex.Pattern;

/** {@code app_trans_id} is {@code yyMMdd_<unique>} in Vietnam time and at most 40 characters. */
public final class ZaloPayReferences {
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyMMdd");
    private static final Pattern OWNED = Pattern.compile("^\\d{6}_ZP[A-Za-z0-9]+$");

    private ZaloPayReferences() {}

    public static boolean owns(String providerReference) {
        return providerReference != null && OWNED.matcher(providerReference).matches();
    }

    public static String appTransId(long orderId, long attemptId) {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        return appTransId(orderId, attemptId, Instant.now(), suffix);
    }

    /** {@code yyMMdd_appId_R{refundId}}, at most 45 characters, in Vietnam time. */
    public static String mRefundId(int appId, long refundId, Instant now) {
        if (appId <= 0 || refundId <= 0) throw new IllegalArgumentException("ZaloPay refund id is incomplete");
        String id = DAY.format(now.atZone(ZONE)) + "_" + appId + "_R" + refundId;
        if (id.length() > 45) throw new IllegalArgumentException("m_refund_id exceeds 45 characters");
        return id;
    }

    public static String refundEvidence(String merchantRefundId) {
        return "zalopay:refund:" + merchantRefundId;
    }

    /** The merchant refund id stored on the ledger, or null when this refund has not been sent. */
    public static String merchantRefundId(String evidence) {
        String prefix = "zalopay:refund:";
        if (evidence == null || !evidence.startsWith(prefix)) return null;
        String id = evidence.substring(prefix.length());
        return id.matches("\\d{6}_\\d{1,10}_R\\d{1,18}") && id.length() <= 45 ? id : null;
    }

    /** {@code suffix} is a short token so a shared sandbox app id cannot collide across developers. */
    public static String appTransId(long orderId, long attemptId, Instant now, String suffix) {
        String day = DAY.format(now.atZone(ZONE));
        String token = suffix == null ? "" : suffix.replaceAll("[^A-Za-z0-9]", "");
        if (token.length() > 8) token = token.substring(0, 8);
        String withOrder = day + "_ZP" + token + "o" + orderId + "a" + attemptId;
        if (withOrder.length() <= 40) return withOrder;
        String compact = day + "_ZP" + token + "a" + attemptId;
        return compact.length() <= 40 ? compact : compact.substring(0, 40);
    }
}
