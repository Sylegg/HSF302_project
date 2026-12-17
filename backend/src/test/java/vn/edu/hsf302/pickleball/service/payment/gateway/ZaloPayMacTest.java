package vn.edu.hsf302.pickleball.service.payment.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** Known answers for ZaloPay API v2. The callback vector is the sample published by ZaloPay. */
class ZaloPayMacTest {
    /** Public sandbox key1 from the ZaloPay v2 create sample. */
    private static final String KEY1 = "PcY4iZIKFCIdgZvA6ueMcMHHUbRLYjPL";
    /** Public sandbox key2 that signs the published callback sample. */
    private static final String KEY2 = "kLtgPl8HHhfvMuDHPwKfgfsY4Ydm9eIz";
    private static final String CALLBACK_DATA = "{\"app_id\":2553,\"app_trans_id\":\"200904_2553_1598435687208\","
            + "\"app_time\":1599189392817,\"app_user\":\"demo\",\"amount\":10000,"
            + "\"embed_data\":\"{\\\"merchantinfo\\\":\\\"embeddata123\\\",\\\"promotioninfo\\\":\\\"\\\"}\","
            + "\"item\":\"[{\\\"itemid\\\":\\\"knb\\\",\\\"itemname\\\":\\\"kim nguyen bao\\\",\\\"itemprice\\\":198400,"
            + "\\\"itemquantity\\\":1}]\",\"zp_trans_id\":200904000000389,\"server_time\":1599189413498,\"channel\":38,"
            + "\"merchant_user_id\":\"7ZMSl3nEg5sOUJzOLSoUFT8xKNQVaLOLXHB--8Eytqc\",\"user_fee_amount\":0,"
            + "\"discount_amount\":0}";

    @Test
    void createMacFollowsTheV2FieldOrder() {
        assertThat(ZaloPaySigner.createMac(KEY1, 2553, "220817_1660717311101", "ZaloPayDemo", 10000L,
                1660717311101L, "{}", "[]"))
                .isEqualTo("a8c44a03f4a7892c1bf45bb8497e87369eb826033b2dcdf9efd44ce5b0d6f2e5");
    }

    @Test
    void queryMacSignsAppIdTransIdAndKey1() {
        assertThat(ZaloPaySigner.queryMac(KEY1, 2553, "220817_1660717311101"))
                .isEqualTo("e8bda7561b48d289a7c7d802318ce53fe925a5b4c0a87551f9bc15ba29de44be");
    }

    @Test
    void callbackMacMatchesThePublishedSampleAndRejectsATamperedMac() {
        assertThat(ZaloPaySigner.callbackMac(KEY2, CALLBACK_DATA))
                .isEqualTo("d8d33baf449b31d7f9b94fa50d7c942c08cd4d83f28fa185557da21acb104f67");
        assertThat(ZaloPaySigner.verifyCallbackMac(KEY2, CALLBACK_DATA,
                "d8d33baf449b31d7f9b94fa50d7c942c08cd4d83f28fa185557da21acb104f67")).isTrue();
        assertThat(ZaloPaySigner.verifyCallbackMac(KEY2, CALLBACK_DATA,
                "D8D33BAF449B31D7F9B94FA50D7C942C08CD4D83F28FA185557DA21ACB104F67")).isTrue();
        assertThat(ZaloPaySigner.verifyCallbackMac(KEY2, CALLBACK_DATA,
                "d8d33baf449b31d7f9b94fa50d7c942c08cd4d83f28fa185557da21acb104f68")).isFalse();
        assertThat(ZaloPaySigner.verifyCallbackMac(KEY2, CALLBACK_DATA, "short")).isFalse();
        assertThat(ZaloPaySigner.verifyCallbackMac(KEY2, null, "abc")).isFalse();
    }

    @Test
    void appTransIdUsesVietnamDateAndStaysWithinFortyCharacters() {
        var beforeMidnight = Instant.parse("2026-12-15T16:59:00Z");
        var afterMidnight = Instant.parse("2026-12-15T17:00:00Z");
        assertThat(ZaloPayReferences.appTransId(9, 42, beforeMidnight, "abcd1234")).startsWith("261215_ZP");
        String id = ZaloPayReferences.appTransId(9, 42, afterMidnight, "abcd1234");
        assertThat(id).isEqualTo("261216_ZPabcd1234o9a42");
        assertThat(ZaloPayReferences.owns(id)).isTrue();
        assertThat(id).hasSizeLessThanOrEqualTo(40);
        assertThat(ZaloPayReferences.owns("HSFVINH33")).isFalse();
        String huge = ZaloPayReferences.appTransId(Long.MAX_VALUE, Long.MAX_VALUE, afterMidnight, "abcd1234");
        assertThat(huge).hasSizeLessThanOrEqualTo(40);
        assertThat(ZaloPayReferences.owns(huge)).isTrue();
    }

    @Test
    void refundMacUsesTheProviderFieldOrderWithoutAFee() {
        assertThat(ZaloPaySigner.refundMac(KEY1, 2553, "200904000000389", 10000L, "Hoan tien", 1599189413498L))
                .isEqualTo("08f9459ee179af189345c658b06760375dcde4b96091fcf10b32654e7581ded6");
        assertThat(ZaloPaySigner.queryRefundMac(KEY1, 2553, "190308_2553_123456", 123456789L))
                .isEqualTo("24719c2bf102ddac7f76a2b28912b8f60d7029e4da38ac72ac80bc65bed00ea3");
    }

    @Test
    void merchantRefundIdUsesTheVietnamDayAndRoundTripsThroughEvidence() {
        String id = ZaloPayReferences.mRefundId(2554, 200, Instant.parse("2026-12-15T17:00:00Z"));
        assertThat(id).isEqualTo("261216_2554_R200");
        assertThat(id).hasSizeLessThanOrEqualTo(45);
        assertThat(ZaloPayReferences.merchantRefundId(ZaloPayReferences.refundEvidence(id))).isEqualTo(id);
        assertThat(ZaloPayReferences.merchantRefundId("vnpay:refund:1")).isNull();
        assertThatThrownBy(() -> ZaloPayReferences.mRefundId(0, 1, Instant.parse("2026-12-15T17:00:00Z")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void amountIsWholeVnd() {
        assertThat(ZaloPayGateway.vnd(new BigDecimal("10000.0000"))).isEqualTo(10000L);
        assertThatThrownBy(() -> ZaloPayGateway.vnd(new BigDecimal("10000.50")))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
