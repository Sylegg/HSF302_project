package vn.edu.hsf302.pickleball.service.payment.gateway;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * VNPay sandbox adapter (API 2.1.0). Enabled only when the terminal code and hash secret are configured, for
 * example through VNPAY_TMN_CODE and VNPAY_HASH_SECRET in backend/.env.
 */
@Component
public class VnPayGateway implements PaymentGateway {
    public static final String SCOPE = "vnpay";
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final String VERSION = "2.1.0";
    private static final String SERVER_IP = "127.0.0.1";
    private static final Logger LOG = LoggerFactory.getLogger(VnPayGateway.class);

    private final String tmnCode;
    private final String hashSecret;
    private final String payUrl;
    private final String apiUrl;
    private final String returnUrl;
    private final RestClient http;

    public VnPayGateway(@Value("${vnpay.tmn-code:${VNPAY_TMN_CODE:}}") String tmnCode,
                        @Value("${vnpay.hash-secret:${VNPAY_HASH_SECRET:}}") String hashSecret,
                        @Value("${vnpay.pay-url:${VNPAY_PAY_URL:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}}") String payUrl,
                        @Value("${vnpay.api-url:${VNPAY_API_URL:https://sandbox.vnpayment.vn/merchant_webapi/api/transaction}}") String apiUrl,
                        @Value("${vnpay.return-url:${VNPAY_RETURN_URL:http://localhost:5173/payment/result}}") String returnUrl) {
        this.tmnCode = tmnCode == null ? "" : tmnCode.strip();
        this.hashSecret = hashSecret == null ? "" : hashSecret.strip();
        this.payUrl = payUrl;
        this.apiUrl = apiUrl;
        this.returnUrl = returnUrl;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public String scope() { return SCOPE; }

    @Override
    public boolean enabled() { return !tmnCode.isEmpty() && !hashSecret.isEmpty(); }

    @Override
    public String start(AttemptDescriptor attempt) {
        return start(attempt, null);
    }

    @Override
    public String start(AttemptDescriptor attempt, String bankCode) {
        var params = new LinkedHashMap<String, String>();
        params.put("vnp_Version", VERSION);
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", tmnCode);
        params.put("vnp_Amount", minorUnits(attempt.amount()));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", attempt.providerReference());
        params.put("vnp_OrderInfo", "Thanh toan don hang " + attempt.orderId());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", returnUrl);
        params.put("vnp_IpAddr", attempt.clientIp() == null || attempt.clientIp().isBlank() ? SERVER_IP : attempt.clientIp());
        params.put("vnp_CreateDate", stamp(attempt.requestedAt()));
        params.put("vnp_ExpireDate", stamp(attempt.expiresAt()));
        if (bankCode != null && !bankCode.isBlank()) params.put("vnp_BankCode", bankCode);
        return payUrl + "?" + VnPaySigner.signedQuery(hashSecret, params);
    }

    @Override
    public VerifiedPaymentNotice verify(Map<String, String> rawNotice) {
        if (!enabled() || rawNotice == null || !VnPaySigner.verify(hashSecret, rawNotice)) return null;
        if (!tmnCode.equals(rawNotice.get("vnp_TmnCode"))) return null;
        boolean paid = "00".equals(rawNotice.get("vnp_ResponseCode")) && "00".equals(rawNotice.get("vnp_TransactionStatus"));
        return new VerifiedPaymentNotice(SCOPE, rawNotice.get("vnp_TxnRef"), blankToNull(rawNotice.get("vnp_TransactionNo")),
                paid ? Outcome.SUCCEEDED : Outcome.FAILED, majorUnits(rawNotice.get("vnp_Amount")), "VND",
                instant(rawNotice.get("vnp_PayDate")), "vnpay:ipn:" + rawNotice.get("vnp_TransactionNo"));
    }

    @Override
    public VerifiedPaymentNotice query(AttemptDescriptor attempt) {
        Map<String, String> reply = querydr(attempt.providerReference(), attempt.requestedAt());
        if (!verifiedFor(reply, "querydr", attempt.providerReference())) return unknown(attempt.providerReference());
        String evidence = "vnpay:querydr:" + reply.get("vnp_ResponseId");
        String responseCode = reply.get("vnp_ResponseCode");
        if ("91".equals(responseCode)) {
            return new VerifiedPaymentNotice(SCOPE, attempt.providerReference(), null, Outcome.NOT_FOUND, null, "VND",
                    null, evidence);
        }
        if (!"00".equals(responseCode) || !"01".equals(reply.get("vnp_TransactionType"))) {
            return unknown(attempt.providerReference());
        }
        String status = reply.get("vnp_TransactionStatus");
        Outcome outcome = switch (status == null ? "" : status) {
            case "00" -> Outcome.SUCCEEDED;
            case "02" -> Outcome.FAILED;
            default -> Outcome.UNKNOWN;
        };
        return new VerifiedPaymentNotice(SCOPE, reply.get("vnp_TxnRef"), blankToNull(reply.get("vnp_TransactionNo")),
                outcome, majorUnits(reply.get("vnp_Amount")), "VND", instant(reply.get("vnp_PayDate")), evidence);
    }

    /** Raw reply. Callers must verify its signature and transaction before using it. */
    private Map<String, String> querydr(String providerReference, Instant transactionAt) {
        String requestId = requestId();
        String createDate = stamp(Instant.now());
        String transactionDate = stamp(transactionAt);
        String orderInfo = "Tra cuu giao dich " + providerReference;
        var body = new LinkedHashMap<String, String>();
        body.put("vnp_RequestId", requestId);
        body.put("vnp_Version", VERSION);
        body.put("vnp_Command", "querydr");
        body.put("vnp_TmnCode", tmnCode);
        body.put("vnp_TxnRef", providerReference);
        body.put("vnp_OrderInfo", orderInfo);
        body.put("vnp_TransactionDate", transactionDate);
        body.put("vnp_CreateDate", createDate);
        body.put("vnp_IpAddr", SERVER_IP);
        body.put("vnp_SecureHash", VnPaySigner.hmacSha512(hashSecret, String.join("|", requestId, VERSION, "querydr",
                tmnCode, providerReference, transactionDate, createDate, SERVER_IP, orderInfo)));
        return post(body);
    }

    private boolean verifiedFor(Map<String, String> reply, String command, String reference) {
        return reply != null && trustedReply(reply) && command.equals(reply.get("vnp_Command"))
                && tmnCode.equals(reply.get("vnp_TmnCode")) && reference.equals(reply.get("vnp_TxnRef"))
                && !value(reply, "vnp_ResponseId").isBlank();
    }

    private static RefundResult unavailable(Map<String, String> reply) {
        // An unsigned error can inform the operator but never establish a financial outcome.
        String message = reply == null ? "Không kết nối được với VNPay."
                : "99".equals(reply.get("vnp_ResponseCode")) && value(reply, "vnp_SecureHash").isBlank()
                ? "VNPay báo lỗi chung và không gửi chữ ký xác thực."
                : "Không xác minh được chữ ký hoặc mã giao dịch của VNPay.";
        return new RefundResult(Outcome.UNKNOWN, null, null, null, message);
    }

    private static boolean matchesRefund(Map<String, String> reply, RefundDescriptor refund) {
        BigDecimal amount = majorUnits(reply.get("vnp_Amount"));
        return (refund.full() ? "02" : "03").equals(reply.get("vnp_TransactionType"))
                && amount != null && amount.compareTo(refund.amount()) == 0;
    }

    private static RefundResult unmatchedRefund() {
        return new RefundResult(Outcome.UNKNOWN, null, null, null,
                "Loại giao dịch hoặc số tiền VNPay trả về chưa khớp với yêu cầu hoàn.");

    }

    @Override
    public RefundResult refund(RefundDescriptor refund) {
        String requestId = requestId();
        String createDate = stamp(Instant.now());
        String transactionDate = stamp(refund.originalRequestedAt());
        String type = refund.full() ? "02" : "03";
        String amount = minorUnits(refund.amount());
        String transactionNo = refund.externalTransactionReference() == null ? "" : refund.externalTransactionReference();
        String orderInfo = "Hoan tien " + refund.refundId();
        String createdBy = refund.createdBy() == null ? "admin" : refund.createdBy();
        var body = new LinkedHashMap<String, String>();
        body.put("vnp_RequestId", requestId);
        body.put("vnp_Version", VERSION);
        body.put("vnp_Command", "refund");
        body.put("vnp_TmnCode", tmnCode);
        body.put("vnp_TransactionType", type);
        body.put("vnp_TxnRef", refund.providerReference());
        body.put("vnp_Amount", amount);
        body.put("vnp_OrderInfo", orderInfo);
        body.put("vnp_TransactionNo", transactionNo);
        body.put("vnp_TransactionDate", transactionDate);
        body.put("vnp_CreateBy", createdBy);
        body.put("vnp_CreateDate", createDate);
        body.put("vnp_IpAddr", SERVER_IP);
        body.put("vnp_SecureHash", VnPaySigner.hmacSha512(hashSecret, String.join("|", requestId, VERSION, "refund",
                tmnCode, type, refund.providerReference(), amount, transactionNo, transactionDate, createdBy,
                createDate, SERVER_IP, orderInfo)));
        Map<String, String> reply = post(body);
        if (!verifiedFor(reply, "refund", refund.providerReference())) return unavailable(reply);
        String evidence = "vnpay:refund:" + requestId;
        if (!"00".equals(reply.get("vnp_ResponseCode"))) return new RefundResult(Outcome.FAILED, null, null, evidence);
        if (!matchesRefund(reply, refund)) return unmatchedRefund();
        if (!"00".equals(reply.get("vnp_TransactionStatus"))) {
            return new RefundResult(Outcome.UNKNOWN, null, null, evidence);
        }
        return new RefundResult(Outcome.SUCCEEDED, blankToNull(reply.get("vnp_TransactionNo")),
                majorUnits(reply.get("vnp_Amount")), evidence);
    }

    /**
     * querydr reports a refunded payment with vnp_TransactionType 02 (full) or 03 (partial). Status 00 is a
     * completed refund, 05/06 are still processing and 09 is a rejected refund.
     */
    @Override
    public RefundResult queryRefund(RefundDescriptor refund) {
        Map<String, String> reply = querydr(refund.providerReference(), refund.originalRequestedAt());
        if (!verifiedFor(reply, "querydr", refund.providerReference())) return unavailable(reply);
        if (!"00".equals(reply.get("vnp_ResponseCode"))) {
            return new RefundResult(Outcome.UNKNOWN, null, null, null, "VNPay chưa trả kết quả tra cứu hợp lệ.");
        }
        String evidence = "vnpay:querydr:" + reply.get("vnp_ResponseId");
        String type = reply.get("vnp_TransactionType");
        if ("01".equals(type)) return new RefundResult(Outcome.UNKNOWN, null, null, evidence,
                "VNPay mới xác nhận khoản thu ban đầu, chưa xác nhận hoàn tiền.");
        if (!matchesRefund(reply, refund)) return unmatchedRefund();
        return switch (value(reply, "vnp_TransactionStatus")) {
            case "00" -> new RefundResult(Outcome.SUCCEEDED, blankToNull(reply.get("vnp_TransactionNo")),
                    majorUnits(reply.get("vnp_Amount")), evidence);
            case "09" -> new RefundResult(Outcome.FAILED, null, null, evidence);
            default -> new RefundResult(Outcome.UNKNOWN, null, null, evidence);
        };
    }

    /** Response checksum of querydr/refund replies (VNPay 2.1.0 field order). */
    private boolean trustedReply(Map<String, String> reply) {
        String data = String.join("|", value(reply, "vnp_ResponseId"), value(reply, "vnp_Command"),
                value(reply, "vnp_ResponseCode"), value(reply, "vnp_Message"), value(reply, "vnp_TmnCode"),
                value(reply, "vnp_TxnRef"), value(reply, "vnp_Amount"), value(reply, "vnp_BankCode"),
                value(reply, "vnp_PayDate"), value(reply, "vnp_TransactionNo"), value(reply, "vnp_TransactionType"),
                value(reply, "vnp_TransactionStatus"), value(reply, "vnp_OrderInfo"));
        if ("querydr".equals(reply.get("vnp_Command"))) {
            data = data + "|" + value(reply, "vnp_PromotionCode") + "|" + value(reply, "vnp_PromotionAmount");
        }
        String received = reply.get("vnp_SecureHash");
        if (received == null || received.isBlank()) {
            LOG.warn("VNPay reply has no checksum (responseCode={})", value(reply, "vnp_ResponseCode"));
            return false;
        }
        boolean trusted = VnPaySigner.sameHash(VnPaySigner.hmacSha512(hashSecret, data), received);
        if (!trusted) LOG.warn("VNPay reply {} rejected: checksum mismatch", reply.get("vnp_ResponseId"));
        return trusted;
    }

    private Map<String, String> post(Map<String, String> body) {
        if (!enabled()) return null;
        try {
            Map<String, Object> reply = http.post().uri(apiUrl).contentType(MediaType.APPLICATION_JSON).body(body)
                    .retrieve().body(new ParameterizedTypeReference<>() {});
            if (reply == null) return null;
            var values = new LinkedHashMap<String, String>();
            reply.forEach((key, value) -> values.put(key, value == null ? null : value.toString()));
            return values;
        } catch (RestClientException error) {
            LOG.warn("VNPay {} call failed: {}", body.get("vnp_Command"), error.getMessage());
            return null;
        }
    }

    private static VerifiedPaymentNotice unknown(String reference) {
        return new VerifiedPaymentNotice(SCOPE, reference, null, Outcome.UNKNOWN, null, "VND", null, null);
    }

    static String minorUnits(BigDecimal amount) {
        try {
            return amount.movePointRight(2).setScale(0, java.math.RoundingMode.UNNECESSARY).toPlainString();
        } catch (ArithmeticException error) {
            throw new IllegalArgumentException("VNPay amount must have at most two decimals", error);
        }
    }

    static BigDecimal majorUnits(String minor) {
        if (minor == null || !minor.matches("[0-9]{1,20}")) return null;
        return new BigDecimal(minor).movePointLeft(2);
    }

    static String stamp(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZONE).format(STAMP);
    }

    static Instant instant(String stamp) {
        if (stamp == null || stamp.isBlank()) return null;
        try {
            return LocalDateTime.parse(stamp, STAMP).atZone(ZONE).toInstant();
        } catch (DateTimeParseException error) {
            return null;
        }
    }

    private static String requestId() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 20);
    }

    private static String value(Map<String, String> map, String key) {
        String value = map.get(key);
        return value == null ? "" : value;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
