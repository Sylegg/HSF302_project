package vn.edu.hsf302.pickleball.service.payment.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

/**
 * ZaloPay sandbox adapter (API v2). It sits beside {@link VnPayGateway} and does not replace it. Refund is not
 * implemented. The adapter signs, sends and verifies; the ledger is written by the checkout service and settlement.
 */
@Component
public class ZaloPayGateway {
    public static final String SCOPE = "zalopay";
    private static final Logger LOG = LoggerFactory.getLogger(ZaloPayGateway.class);

    private final int appId;
    private final String key1;
    private final String key2;
    private final String createOrderUrl;
    private final String queryOrderUrl;
    private final String callbackUrl;
    private final String redirectUrl;
    private final boolean enabled;
    private final RestClient http;
    private final ObjectMapper json = new ObjectMapper();

    public ZaloPayGateway(ZaloPayProperties properties) {
        this.appId = properties.getAppId();
        this.key1 = strip(properties.getKey1());
        this.key2 = strip(properties.getKey2());
        this.createOrderUrl = strip(properties.getCreateOrderUrl());
        this.queryOrderUrl = strip(properties.getQueryOrderUrl());
        this.callbackUrl = strip(properties.getCallbackUrl());
        this.redirectUrl = strip(properties.getRedirectUrl());
        this.enabled = properties.enabled();
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    public boolean enabled() { return enabled; }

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
