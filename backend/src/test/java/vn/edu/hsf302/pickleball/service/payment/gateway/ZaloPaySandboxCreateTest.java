package vn.edu.hsf302.pickleball.service.payment.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;

/** One live create against the ZaloPay sandbox. Run with ZALOPAY_LIVE=true. */
@EnabledIfEnvironmentVariable(named = "ZALOPAY_LIVE", matches = "true")
class ZaloPaySandboxCreateTest {
    @Test
    void sandboxCreateReturnsOrderUrl() throws Exception {
        Properties env = new Properties();
        Path envFile = Files.exists(Path.of(".env")) ? Path.of(".env") : Path.of("backend/.env");
        try (var in = Files.newInputStream(envFile)) {
            env.load(in);
        }
        var properties = new ZaloPayProperties();
        properties.setAppId(Integer.parseInt(env.getProperty("ZALOPAY_APP_ID")));
        properties.setKey1(env.getProperty("ZALOPAY_KEY1"));
        properties.setKey2(env.getProperty("ZALOPAY_KEY2"));
        properties.setCreateOrderUrl(env.getProperty("ZALOPAY_CREATE_ORDER_URL"));
        properties.setQueryOrderUrl(env.getProperty("ZALOPAY_QUERY_ORDER_URL"));
        properties.setCallbackUrl(env.getProperty("ZALOPAY_CALLBACK_URL",
                "http://localhost:8080/api/payments/zalopay/callback"));
        properties.setRedirectUrl(env.getProperty("ZALOPAY_REDIRECT_URL",
                "http://localhost:5173/payment/result"));
        assertThat(properties.enabled()).isTrue();

        String appTransId = ZaloPayReferences.appTransId(9, System.currentTimeMillis() % 1_000_000);
        var attempt = new AttemptDescriptor(1, 9, appTransId, new BigDecimal("10000"), "VND",
                Instant.now(), Instant.now(), null);
        var created = new ZaloPayGateway(properties).createOrder(attempt, "user_9");

        assertThat(created.returnCode()).as(created.message()).isEqualTo(1);
        assertThat(created.orderUrl()).startsWith("https://");
    }
}
