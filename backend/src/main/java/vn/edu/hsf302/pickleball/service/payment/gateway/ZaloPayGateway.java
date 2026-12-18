package vn.edu.hsf302.pickleball.service.payment.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

/**
 * ZaloPay sandbox adapter (API v2). It sits beside {@link VnPayGateway} and does not replace it.
 * Refund calls stay in this adapter; {@code RefundService} writes the ledger. The adapter only signs, sends and verifies.
 */
@Component
public class ZaloPayGateway {
    public static final String SCOPE = "zalopay";
    private static final Logger LOG = LoggerFactory.getLogger(ZaloPayGateway.class);
    /** Browser agent. The JDK default {@code Java/…} is a common sandbox-edge block on other routes. */
    private static final String USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            + "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    private final int appId;
    private final String key1;
    private final String key2;
    private final String createOrderUrl;
    private final String queryOrderUrl;
    private final String refundUrl;
    private final String queryRefundUrl;
    private final String callbackUrl;
    private final String redirectUrl;
    private final boolean enabled;
    private final boolean simulateRefundSuccess;
    private final RestClient http;
    private final ObjectMapper json = new ObjectMapper();

    public ZaloPayGateway(ZaloPayProperties properties) {
        this.appId = properties.getAppId();
        this.key1 = strip(properties.getKey1());
        this.key2 = strip(properties.getKey2());
        this.createOrderUrl = strip(properties.getCreateOrderUrl());
        this.queryOrderUrl = strip(properties.getQueryOrderUrl());
        this.refundUrl = strip(properties.getRefundUrl());
        this.queryRefundUrl = strip(properties.getQueryRefundUrl());
        this.callbackUrl = strip(properties.getCallbackUrl());
        this.redirectUrl = strip(properties.getRedirectUrl());
        this.enabled = properties.enabled();
        this.simulateRefundSuccess = properties.isSimulateRefundSuccess();
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(factory)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT)
                .build();
    }

    public boolean enabled() { return enabled; }

    /** Local success after an admin confirmation when the sandbox does not confirm the refund. */
    public boolean simulateRefundSuccess() { return simulateRefundSuccess; }

    public String newMerchantRefundId(long refundId) {
        return ZaloPayReferences.mRefundId(appId, refundId, Instant.now());
    }

    /** A refund request ZaloPay accepted into its pipeline. {@code transportError} means nothing was stored. */
    public record RefundSubmission(boolean transportError, int returnCode, String zaloRefundId, String message) {}

    /** Query result. {@code processing} is return code 3 and must be queried again, not treated as failure. */
    public record RefundStatus(Outcome outcome, String externalReference, BigDecimal amount, String notice,
                               boolean processing) {}

    public record CreateOrderResult(boolean accepted, boolean transportError, String orderUrl, int returnCode,
                                    int subReturnCode, String message) {}

    /** A verified callback. {@code notice} is null when the mac is valid but the payload is not an order payment. */
    public record CallbackVerdict(boolean authentic, VerifiedPaymentNotice notice) {}

    /**
     * Creates a ZaloPay order for an attempt whose provider reference is already the {@code app_trans_id}.
     * {@code appTime} is the current epoch millis, as required by API v2.
     */
    public CreateOrderResult createOrder(AttemptDescriptor attempt, String appUser) {
        if (!enabled) return new CreateOrderResult(false, false, null, 0, 0, "ZaloPay chưa được cấu hình.");
        long amount = vnd(attempt.amount());
        long appTime = System.currentTimeMillis();
        String embedData = embed(attempt.orderId());
        String item = "[]";
        String mac = ZaloPaySigner.createMac(key1, appId, attempt.providerReference(), appUser, amount, appTime,
                embedData, item);
        var body = new LinkedHashMap<String, Object>();
        body.put("app_id", appId);
        body.put("app_trans_id", attempt.providerReference());
        body.put("app_user", appUser);
        body.put("app_time", appTime);
        body.put("amount", amount);
        body.put("item", item);
        body.put("embed_data", embedData);
        body.put("callback_url", callbackUrl);
        body.put("description", "Pickleball - Thanh toan don hang #" + attempt.orderId());
        body.put("bank_code", "");
        body.put("mac", mac);
        JsonNode reply = post(createOrderUrl, body);
        if (reply == null) return new CreateOrderResult(false, true, null, 0, 0, "Không kết nối được với ZaloPay.");
        int returnCode = reply.path("return_code").asInt(0);
        int sub = reply.path("sub_return_code").asInt(0);
        String message = text(reply, "sub_return_message");
        if (message == null) message = text(reply, "return_message");
        String orderUrl = text(reply, "order_url");
        boolean accepted = returnCode == 1 && orderUrl != null && orderUrl.startsWith("https://");
        if (!accepted) LOG.warn("ZaloPay create {} returned {} / {}", attempt.providerReference(), returnCode, sub);
        return new CreateOrderResult(accepted, false, accepted ? orderUrl : null, returnCode, sub, message);
    }

    public CallbackVerdict readCallback(String data, String mac, Integer type) {
        if (!enabled) throw new IllegalStateException("ZaloPay is not configured");
        if (!ZaloPaySigner.verifyCallbackMac(key2, data, mac)) return new CallbackVerdict(false, null);
        if (type != null && type != 1) return new CallbackVerdict(true, null);
        try {
            JsonNode payload = json.readTree(data);
            if (payload.path("app_id").asInt(0) != appId) {
                LOG.warn("ZaloPay callback app_id does not match this merchant");
                return new CallbackVerdict(true, null);
            }
            String appTransId = text(payload, "app_trans_id");
            if (appTransId == null) throw new IllegalArgumentException("callback data has no app_trans_id");
            String zpTransId = text(payload, "zp_trans_id");
            BigDecimal amount = payload.hasNonNull("amount")
                    ? BigDecimal.valueOf(payload.get("amount").asLong()) : null;
            long serverTime = payload.path("server_time").asLong(0);
            Instant occurred = serverTime > 0 ? Instant.ofEpochMilli(serverTime) : Instant.now();
            return new CallbackVerdict(true, new VerifiedPaymentNotice(SCOPE, appTransId, zpTransId, Outcome.SUCCEEDED,
                    amount, "VND", occurred, "zalopay:callback:" + (zpTransId == null ? appTransId : zpTransId)));
        } catch (RuntimeException | com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalArgumentException("ZaloPay callback data is not usable", error);
        }
    }

    public VerifiedPaymentNotice query(AttemptDescriptor attempt) {
        if (!enabled) return unknown(attempt.providerReference());
        String mac = ZaloPaySigner.queryMac(key1, appId, attempt.providerReference());
        var body = new LinkedHashMap<String, Object>();
        body.put("app_id", appId);
        body.put("app_trans_id", attempt.providerReference());
        body.put("mac", mac);
        JsonNode reply = post(queryOrderUrl, body);
        if (reply == null || reply.path("is_processing").asBoolean(false)) return unknown(attempt.providerReference());
        String evidence = "zalopay:query:" + attempt.providerReference();
        return switch (reply.path("return_code").asInt(0)) {
            case 1 -> new VerifiedPaymentNotice(SCOPE, attempt.providerReference(), text(reply, "zp_trans_id"),
                    Outcome.SUCCEEDED, money(reply), "VND", null, evidence);
            case 2 -> new VerifiedPaymentNotice(SCOPE, attempt.providerReference(), text(reply, "zp_trans_id"),
                    Outcome.FAILED, money(reply), "VND", null, evidence);
            default -> unknown(attempt.providerReference());
        };
    }

    /**
     * Submits a full or partial refund. The caller must reuse {@code merchantRefundId} for the later query.
     * A null body is a transport failure and the id must not be treated as accepted.
     */
    public RefundSubmission submitRefund(String zpTransId, BigDecimal amount, String merchantRefundId, String description) {
        if (!enabled) return new RefundSubmission(true, 0, null, "ZaloPay chưa được cấu hình.");
        if (!refundRequestReady(zpTransId, amount, merchantRefundId, description)) {
            return new RefundSubmission(true, 0, null, "Thiếu dữ liệu hoàn tiền ZaloPay.");
        }
        long timestamp = System.currentTimeMillis();
        long vnd = vnd(amount);
        LOG.debug("ZaloPay refund fields app_id={} key1_len={} zp_trans_id={} zp_len={} m_refund_id={} amount={} "
                        + "description_len={} timestamp={} timestamp_digits={}",
                appId, key1.length(), zpTransId, zpTransId.length(), merchantRefundId, vnd, description.length(),
                timestamp, Long.toString(timestamp).length());
        String mac = ZaloPaySigner.refundMac(key1, appId, zpTransId, vnd, description, timestamp);
        var body = new LinkedHashMap<String, Object>();
        body.put("app_id", appId);
        body.put("m_refund_id", merchantRefundId);
        body.put("zp_trans_id", zpTransId);
        body.put("amount", vnd);
        body.put("timestamp", timestamp);
        body.put("description", description);
        body.put("mac", mac);
        ProviderReply reply = postForm(refundUrl, body);
        if (reply.body == null) {
            LOG.info("ZaloPay refund evidence m_refund_id={} zp_trans_id={} http={} response=null",
                    merchantRefundId, zpTransId, reply.httpStatus);
            return new RefundSubmission(true, 0, null, unavailable(reply.httpStatus));
        }
        LOG.info("ZaloPay refund evidence m_refund_id={} zp_trans_id={} response={}", merchantRefundId, zpTransId, reply.body);
        int code = reply.body.path("return_code").asInt(0);
        String message = text(reply.body, "sub_return_message");
        if (message == null) message = text(reply.body, "return_message");
        if (code != 1 && code != 3) {
            LOG.warn("ZaloPay refund {} returned {} / {}", merchantRefundId, code, reply.body.path("sub_return_code").asInt(0));
        }
        return new RefundSubmission(false, code, text(reply.body, "refund_id"), message);
    }

    public RefundStatus queryRefund(String merchantRefundId) {
        if (!enabled) return new RefundStatus(Outcome.UNKNOWN, null, null, "ZaloPay chưa được cấu hình.", false);
        if (merchantRefundId == null || merchantRefundId.isBlank() || appId <= 0 || key1.isBlank()) {
            LOG.warn("ZaloPay refund query missing fields app_id={} key1_present={} m_refund_id_present={}",
                    appId, !key1.isBlank(), merchantRefundId != null && !merchantRefundId.isBlank());
            return new RefundStatus(Outcome.UNKNOWN, null, null, "Thiếu dữ liệu hoàn tiền ZaloPay.", false);
        }
        long timestamp = System.currentTimeMillis();
        LOG.debug("ZaloPay refund query fields app_id={} key1_len={} m_refund_id={} timestamp={} timestamp_digits={}",
                appId, key1.length(), merchantRefundId, timestamp, Long.toString(timestamp).length());
        String mac = ZaloPaySigner.queryRefundMac(key1, appId, merchantRefundId, timestamp);
        var body = new LinkedHashMap<String, Object>();
        body.put("app_id", appId);
        body.put("m_refund_id", merchantRefundId);
        body.put("timestamp", timestamp);
        body.put("mac", mac);
        ProviderReply reply = postForm(queryRefundUrl, body);
        if (reply.body == null) {
            LOG.info("ZaloPay refund query evidence m_refund_id={} http={} response=null", merchantRefundId, reply.httpStatus);
            return new RefundStatus(Outcome.UNKNOWN, null, null, unavailable(reply.httpStatus), false);
        }
        LOG.info("ZaloPay refund query evidence m_refund_id={} response={}", merchantRefundId, reply.body);
        String external = text(reply.body, "refund_id");
        BigDecimal amount = money(reply.body);
        String message = text(reply.body, "sub_return_message");
        if (message == null) message = text(reply.body, "return_message");
        return switch (reply.body.path("return_code").asInt(0)) {
            case 1 -> new RefundStatus(Outcome.SUCCEEDED, external, amount, message, false);
            case 2 -> new RefundStatus(Outcome.FAILED, external, amount, message, false);
            case 3 -> new RefundStatus(Outcome.UNKNOWN, external, amount,
                    message == null ? "ZaloPay đang hoàn tiền." : message, true);
            default -> new RefundStatus(Outcome.UNKNOWN, external, amount,
                    message == null ? "ZaloPay chưa xác nhận hoàn tiền." : message, false);
        };
    }

    /** Whole VND. Fractional amounts are rejected so a float never reaches the provider. */
    public static long vnd(BigDecimal amount) {
        if (amount == null) throw new IllegalArgumentException("ZaloPay amount is required");
        BigDecimal plain = amount.stripTrailingZeros();
        if (plain.scale() > 0) throw new IllegalArgumentException("ZaloPay amount must be whole VND");
        return plain.longValueExact();
    }

    private String embed(long orderId) {
        var fields = new LinkedHashMap<String, String>();
        fields.put("redirecturl", redirectUrl);
        fields.put("orderId", Long.toString(orderId));
        try {
            return json.writeValueAsString(fields);
        } catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalStateException("Could not build ZaloPay embed_data", error);
        }
    }

    /** A provider body, or a null body with the HTTP status when the edge refused the call. */
    private record ProviderReply(JsonNode body, int httpStatus) {}

    /**
     * Form body used by the published v2 refund sample. The MAC is over the raw values; this method only encodes them.
     */
    private ProviderReply postForm(String url, Map<String, Object> body) {
        String form = body.entrySet().stream()
                .map(entry -> encode(entry.getKey()) + "=" + encode(String.valueOf(entry.getValue())))
                .collect(Collectors.joining("&"));
        LOG.debug("ZaloPay POST {} headers=[Content-Type: application/x-www-form-urlencoded, Accept: application/json, "
                        + "User-Agent: {}] body={}",
                url, USER_AGENT, maskForm(form));
        try {
            String raw = http.post().uri(url)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .body(form)
                    .retrieve()
                    .body(String.class);
            if (raw == null || raw.isBlank()) return new ProviderReply(null, 200);
            return new ProviderReply(json.readTree(raw), 200);
        } catch (RestClientResponseException error) {
            LOG.warn("ZaloPay call to {} failed: HTTP {} body {}", url, error.getStatusCode().value(),
                    abbreviate(error.getResponseBodyAsString()));
            return new ProviderReply(null, error.getStatusCode().value());
        } catch (RestClientException | com.fasterxml.jackson.core.JacksonException error) {
            LOG.warn("ZaloPay call to {} failed: {}", url, error.getMessage());
            return new ProviderReply(null, 0);
        }
    }

    private boolean refundRequestReady(String zpTransId, BigDecimal amount, String merchantRefundId, String description) {
        boolean zp = zpTransId != null && !zpTransId.isBlank();
        boolean id = merchantRefundId != null && !merchantRefundId.isBlank();
        boolean reason = description != null && !description.isBlank();
        boolean money = amount != null;
        boolean ready = appId > 0 && !key1.isBlank() && zp && id && reason && money;
        if (!ready) {
            LOG.warn("ZaloPay refund missing fields app_id={} key1_present={} amount_present={} zp_present={} "
                            + "m_refund_id_present={} description_present={}",
                    appId, !key1.isBlank(), money, zp, id, reason);
        }
        return ready;
    }

    private static String unavailable(int httpStatus) {
        if (httpStatus == 403) {
            return "ZaloPay từ chối yêu cầu hoàn tiền (HTTP 403 Permission Denied) trước khi xử lý dữ liệu.";
        }
        return "Không kết nối được với ZaloPay.";
    }

    private static String maskForm(String form) {
        return form.replaceAll("(^|&)mac=[^&]*", "$1mac=***");
    }

    private static String abbreviate(String value) {
        if (value == null || value.isBlank()) return "";
        String flat = value.replaceAll("\\s+", " ").strip();
        return flat.length() <= 180 ? flat : flat.substring(0, 180);
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private JsonNode post(String url, Map<String, Object> body) {
        try {
            String raw = http.post().uri(url).contentType(MediaType.APPLICATION_JSON).body(body)
                    .retrieve().body(String.class);
            if (raw == null || raw.isBlank()) return null;
            return json.readTree(raw);
        } catch (RestClientException | com.fasterxml.jackson.core.JacksonException error) {
            LOG.warn("ZaloPay call to {} failed: {}", url, error.getMessage());
            return null;
        }
    }

    private static VerifiedPaymentNotice unknown(String reference) {
        return new VerifiedPaymentNotice(SCOPE, reference, null, Outcome.UNKNOWN, null, "VND", null, null);
    }

    private static BigDecimal money(JsonNode node) {
        return node.hasNonNull("amount") ? BigDecimal.valueOf(node.get("amount").asLong()) : null;
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) return null;
        String text = value.asText();
        return text == null || text.isBlank() || "null".equals(text) ? null : text;
    }

    private static String strip(String value) { return value == null ? "" : value.strip(); }
}
