package vn.edu.hsf302.pickleball.service.payment.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.RefundDescriptor;

/** querydr/refund replies served by a local stand-in for the VNPay merchant API. */
class VnPayGatewayApiTest {
    private static final String SECRET = "TESTSECRET0123456789";
    private static final Instant T = Instant.parse("2026-12-13T03:00:00Z");

    private HttpServer server;
    private volatile String replyJson;
    private VnPayGateway gateway;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] body = replyJson.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        gateway = new VnPayGateway("TMN01", SECRET, "http://pay",
                "http://127.0.0.1:" + server.getAddress().getPort() + "/api", "http://return");
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void unsignedSandboxErrorCannotCompleteRefund() {
        replyJson = json(Map.of("vnp_ResponseCode", "99", "vnp_Message", "Unexpected error"));
        var result = gateway.queryRefund(refund());
        assertThat(result.outcome()).isEqualTo(Outcome.UNKNOWN);
        assertThat(result.notice()).contains("chữ ký");
        assertThat(result.evidenceRef()).isNull();
    }

    @Test
    void onlyMatchingSignedRefundCanComplete() {
        var reply = queryReply("00", "03", "00");
        reply.put("vnp_Amount", "5000000");
        replyJson = json(signed(reply));
        assertThat(gateway.queryRefund(refund()).outcome()).isEqualTo(Outcome.SUCCEEDED);
        for (String field : java.util.List.of("vnp_TmnCode", "vnp_TxnRef", "vnp_Amount", "vnp_TransactionType", "vnp_Command")) {
            var mismatch = new LinkedHashMap<>(reply);
            mismatch.put(field, "01");
            replyJson = json(signed(mismatch));
            assertThat(gateway.queryRefund(refund()).outcome()).as(field).isEqualTo(Outcome.UNKNOWN);
        }
    }

    @Test
    void signedQueryReplyIsTrustedAndMapped() {
        replyJson = json(signed(queryReply("00", "01", "00")));
        var notice = gateway.query(attempt());
        assertThat(notice.outcome()).isEqualTo(Outcome.SUCCEEDED);
        assertThat(notice.observedAmount()).isEqualByComparingTo("120000");
        assertThat(notice.externalTransactionReference()).isEqualTo("14000001");
    }

    @Test
    void unsignedErrorReplyIsNotAPaymentResult() {
        replyJson = "{\"vnp_ResponseCode\":\"99\",\"vnp_Message\":\"Unexpected error\"}";
        assertThat(gateway.query(attempt()).outcome()).isEqualTo(Outcome.UNKNOWN);
    }

    @Test
    void tamperedQueryReplyIsIgnored() {
        var reply = signed(queryReply("00", "01", "00"));
        reply.put("vnp_Amount", "1");
        replyJson = json(reply);
        assertThat(gateway.query(attempt()).outcome()).isEqualTo(Outcome.UNKNOWN);
    }

    @Test
    void reversedOrSuspectedPaymentsStayUnknown() {
        replyJson = json(signed(queryReply("00", "01", "04")));
        assertThat(gateway.query(attempt()).outcome()).isEqualTo(Outcome.UNKNOWN);
        replyJson = json(signed(queryReply("00", "01", "07")));
        assertThat(gateway.query(attempt()).outcome()).isEqualTo(Outcome.UNKNOWN);
        replyJson = json(signed(queryReply("00", "01", "02")));
        assertThat(gateway.query(attempt()).outcome()).isEqualTo(Outcome.FAILED);
    }

    @Test
    void refundSucceedsOnlyWhenTheTransactionStatusIsSuccessful() {
        replyJson = json(signed(refundReply("00", "00")));
        var done = gateway.refund(refund());
        assertThat(done.outcome()).isEqualTo(Outcome.SUCCEEDED);
        assertThat(done.amount()).isEqualByComparingTo("50000");

        replyJson = json(signed(refundReply("00", "05")));
        assertThat(gateway.refund(refund()).outcome()).isEqualTo(Outcome.UNKNOWN);

        replyJson = json(signed(refundReply("94", "")));
        assertThat(gateway.refund(refund()).outcome()).isEqualTo(Outcome.FAILED);
    }

    @Test
    void unsignedSandboxRefundProvidesNoProofOfPayment() {
        replyJson = "{\"vnp_ResponseCode\":\"99\",\"vnp_Message\":\"Unexpected error\"}";
        var result = gateway.refund(refund());
        assertThat(result.outcome()).isEqualTo(Outcome.UNKNOWN);
        assertThat(result.evidenceRef()).isNull();
        assertThat(gateway.queryRefund(refund()).evidenceRef()).isNull();
    }

    private static Map<String, String> queryReply(String code, String type, String status) {
        var reply = new LinkedHashMap<String, String>();
        reply.put("vnp_ResponseId", "r1");
        reply.put("vnp_Command", "querydr");
        reply.put("vnp_ResponseCode", code);
        reply.put("vnp_Message", "ok");
        reply.put("vnp_TmnCode", "TMN01");
        reply.put("vnp_TxnRef", "HSF30");
        reply.put("vnp_Amount", "12000000");
        reply.put("vnp_BankCode", "NCB");
        reply.put("vnp_PayDate", "20261213100500");
        reply.put("vnp_TransactionNo", "14000001");
        reply.put("vnp_TransactionType", type);
        reply.put("vnp_TransactionStatus", status);
        reply.put("vnp_OrderInfo", "Thanh toan don hang 10");
        reply.put("vnp_PromotionCode", "");
        reply.put("vnp_PromotionAmount", "");
        return reply;
    }

    private static Map<String, String> refundReply(String code, String status) {
        var reply = queryReply(code, "03", status);
        reply.put("vnp_Command", "refund");
        reply.put("vnp_Amount", "5000000");
        reply.remove("vnp_PromotionCode");
        reply.remove("vnp_PromotionAmount");
        return reply;
    }

    private static Map<String, String> signed(Map<String, String> reply) {
        String data = String.join("|", reply.get("vnp_ResponseId"), reply.get("vnp_Command"),
                reply.get("vnp_ResponseCode"), reply.get("vnp_Message"), reply.get("vnp_TmnCode"),
                reply.get("vnp_TxnRef"), reply.get("vnp_Amount"), reply.get("vnp_BankCode"), reply.get("vnp_PayDate"),
                reply.get("vnp_TransactionNo"), reply.get("vnp_TransactionType"), reply.get("vnp_TransactionStatus"),
                reply.get("vnp_OrderInfo"));
        if ("querydr".equals(reply.get("vnp_Command"))) {
            data = data + "|" + reply.get("vnp_PromotionCode") + "|" + reply.get("vnp_PromotionAmount");
        }
        reply.put("vnp_SecureHash", VnPaySigner.hmacSha512(SECRET, data));
        return reply;
    }

    private static String json(Map<String, String> values) {
        return values.entrySet().stream()
                .map(entry -> "\"" + entry.getKey() + "\":\"" + entry.getValue() + "\"")
                .collect(Collectors.joining(",", "{", "}"));
    }

    private static AttemptDescriptor attempt() {
        return new AttemptDescriptor(30, 10, "HSF30", new BigDecimal("120000"), "VND", T, T, null);
    }

    private static RefundDescriptor refund() {
        return new RefundDescriptor(200, "HSF30", "14000001", new BigDecimal("50000"), false, T, null);
    }
}
