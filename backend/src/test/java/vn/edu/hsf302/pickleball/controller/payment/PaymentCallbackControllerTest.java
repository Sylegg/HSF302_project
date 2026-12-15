package vn.edu.hsf302.pickleball.controller.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService.CallbackResult;

class PaymentCallbackControllerTest {
    private final OnlinePaymentService payments = mock(OnlinePaymentService.class);
    private final PaymentCallbackController controller = new PaymentCallbackController(payments);

    @Test
    void resultsMapToVnPayResponseCodes() {
        assertThat(code(CallbackResult.APPLIED)).isEqualTo("00");
        assertThat(code(CallbackResult.RECONCILIATION_REQUIRED)).isEqualTo("00");
        assertThat(code(CallbackResult.FAILED_RECORDED)).isEqualTo("00");
        assertThat(code(CallbackResult.DUPLICATE)).isEqualTo("02");
        assertThat(code(CallbackResult.ATTEMPT_NOT_FOUND)).isEqualTo("01");
        assertThat(code(CallbackResult.AMOUNT_MISMATCH)).isEqualTo("04");
        assertThat(code(CallbackResult.INVALID_SIGNATURE)).isEqualTo("97");
    }

    @Test
    void errorsAnswer99SoTheProviderRetries() {
        when(payments.acceptCallback(eq("vnpay"), anyMap())).thenThrow(new IllegalStateException("db down"));
        assertThat(controller.callback("vnpay", Map.of()).getBody()).containsEntry("RspCode", "99");
    }

    @Test
    void oversizedCallbacksAreRejectedBeforeProcessing() {
        Map<String, String> params = new HashMap<>();
        for (int i = 0; i < 41; i++) params.put("p" + i, "v");
        var response = controller.callback("vnpay", params);
        assertThat(response.getStatusCode().value()).isEqualTo(400);
    }

    private String code(CallbackResult result) {
        when(payments.acceptCallback(eq("vnpay"), anyMap())).thenReturn(result);
        return controller.callback("vnpay", Map.of()).getBody().get("RspCode");
    }
}
