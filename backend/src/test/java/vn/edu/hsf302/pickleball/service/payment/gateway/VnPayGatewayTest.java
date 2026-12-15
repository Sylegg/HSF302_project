package vn.edu.hsf302.pickleball.service.payment.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;

class VnPayGatewayTest {
    private static final String SECRET = "TESTSECRET0123456789";
    private final VnPayGateway gateway = new VnPayGateway("TMN01", SECRET,
            "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
            "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction", "http://localhost:5173/payment/result");

    @Test
    void canonicalQuerySortsKeysEncodesValuesAndDropsEmptyOnes() {
        var params = new LinkedHashMap<String, String>();
        params.put("vnp_b", "x y");
        params.put("vnp_a", "1");
        params.put("vnp_c", "");
        assertThat(VnPaySigner.canonicalQuery(params)).isEqualTo("vnp_a=1&vnp_b=x+y");
    }

    @Test
    void signedQueryVerifiesAndTamperingIsRejected() {
        var params = Map.of("vnp_Amount", "15000000", "vnp_TxnRef", "HSF1", "vnp_ResponseCode", "00");
        Map<String, String> received = parse(VnPaySigner.signedQuery(SECRET, params));
        assertThat(VnPaySigner.verify(SECRET, received)).isTrue();

        received.put("vnp_Amount", "100");
        assertThat(VnPaySigner.verify(SECRET, received)).isFalse();
        assertThat(VnPaySigner.verify(SECRET, Map.of("vnp_TxnRef", "HSF1"))).isFalse();
    }

    @Test
    void startBuildsASignedSandboxUrlInMinorUnits() {
        Instant requested = Instant.parse("2026-12-13T03:00:00Z");
        String url = gateway.start(new AttemptDescriptor(7, 42, "HSF7", new BigDecimal("150000.0000"), "VND",
                requested, requested.plusSeconds(900), "10.0.0.5"));

        URI uri = URI.create(url);
        assertThat(uri.getHost()).isEqualTo("sandbox.vnpayment.vn");
        Map<String, String> params = parse(uri.getRawQuery());
        assertThat(params).containsEntry("vnp_Amount", "15000000").containsEntry("vnp_TxnRef", "HSF7")
                .containsEntry("vnp_TmnCode", "TMN01").containsEntry("vnp_CreateDate", "20261213100000")
                .containsEntry("vnp_ExpireDate", "20261213101500").containsEntry("vnp_IpAddr", "10.0.0.5");
        assertThat(VnPaySigner.verify(SECRET, params)).isTrue();
        assertThat(params).doesNotContainKey("vnp_BankCode");
    }

    @Test
    void startOpensTheSandboxCardFormWhenABankCodeIsChosen() {
        Instant requested = Instant.parse("2026-12-13T03:00:00Z");
        var attempt = new AttemptDescriptor(7, 42, "HSF7", new BigDecimal("150000.0000"), "VND",
                requested, requested.plusSeconds(900), "10.0.0.5");
        Map<String, String> domestic = parse(URI.create(gateway.start(attempt, "NCB")).getRawQuery());
        Map<String, String> international = parse(URI.create(gateway.start(attempt, "INTCARD")).getRawQuery());

        assertThat(domestic).containsEntry("vnp_BankCode", "NCB");
        assertThat(international).containsEntry("vnp_BankCode", "INTCARD");
        assertThat(VnPaySigner.verify(SECRET, domestic)).isTrue();
        assertThat(VnPaySigner.verify(SECRET, international)).isTrue();
    }

    @Test
    void amountsWithFractionsOfADongBelowTwoDecimalsAreRejected() {
        assertThat(VnPayGateway.minorUnits(new BigDecimal("10000.50"))).isEqualTo("1000050");
        assertThatThrownBy(() -> VnPayGateway.minorUnits(new BigDecimal("1.001")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(VnPayGateway.majorUnits("15000000")).isEqualByComparingTo("150000");
        assertThat(VnPayGateway.majorUnits("abc")).isNull();
    }

    @Test
    void verifyMapsSignedIpnToANotice() {
        Map<String, String> paid = ipn("00", "00");
        var notice = gateway.verify(paid);
        assertThat(notice).isNotNull();
        assertThat(notice.outcome()).isEqualTo(Outcome.SUCCEEDED);
        assertThat(notice.attemptReference()).isEqualTo("HSF7");
        assertThat(notice.externalTransactionReference()).isEqualTo("14000001");
        assertThat(notice.observedAmount()).isEqualByComparingTo("150000");
        assertThat(notice.occurredAt()).isEqualTo(Instant.parse("2026-12-13T03:05:00Z"));

        assertThat(gateway.verify(ipn("24", "02")).outcome()).isEqualTo(Outcome.FAILED);
    }

    @Test
    void verifyRejectsBadSignatureForeignTerminalAndDisabledGateway() {
        Map<String, String> forged = ipn("00", "00");
        forged.put("vnp_Amount", "1");
        assertThat(gateway.verify(forged)).isNull();

        var params = new LinkedHashMap<>(base("00", "00"));
        params.put("vnp_TmnCode", "OTHER");
        assertThat(gateway.verify(parse(VnPaySigner.signedQuery(SECRET, params)))).isNull();

        var disabled = new VnPayGateway("", "", "p", "a", "r");
        assertThat(disabled.enabled()).isFalse();
        assertThat(disabled.verify(ipn("00", "00"))).isNull();
    }

    private static Map<String, String> ipn(String responseCode, String transactionStatus) {
        return parse(VnPaySigner.signedQuery(SECRET, base(responseCode, transactionStatus)));
    }

    private static Map<String, String> base(String responseCode, String transactionStatus) {
        var params = new LinkedHashMap<String, String>();
        params.put("vnp_TmnCode", "TMN01");
        params.put("vnp_TxnRef", "HSF7");
        params.put("vnp_Amount", "15000000");
        params.put("vnp_ResponseCode", responseCode);
        params.put("vnp_TransactionStatus", transactionStatus);
        params.put("vnp_TransactionNo", "14000001");
        params.put("vnp_PayDate", "20261213100500");
        params.put("vnp_BankCode", "NCB");
        return params;
    }

    private static Map<String, String> parse(String query) {
        var values = new LinkedHashMap<String, String>();
        for (String pair : query.split("&")) {
            int split = pair.indexOf('=');
            values.put(URLDecoder.decode(pair.substring(0, split), StandardCharsets.US_ASCII),
                    URLDecoder.decode(pair.substring(split + 1), StandardCharsets.US_ASCII));
        }
        return values;
    }
}
