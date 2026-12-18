package vn.edu.hsf302.pickleball.config;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService;
import vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService.CallbackResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway.CallbackVerdict;

/** Callback của cổng thanh toán dùng đường dẫn MVC mới, không cần phiên đăng nhập hay CSRF. */
@WebMvcTest(useDefaultFilters = false, includeFilters = @ComponentScan.Filter(type = FilterType.REGEX,
        pattern = "vn\\.edu\\.hsf302\\.pickleball\\.controller\\.payment\\..*CallbackController"))
@Import({PaymentIntegrationSecurity.class, SecurityConfiguration.class})
class PaymentCallbackRoutesTest {
    @Autowired MockMvc mvc;
    @MockitoBean OnlinePaymentService payments;
    @MockitoBean ZaloPayGateway gateway;
    @MockitoBean AccountRepository accounts;

    @Test
    void vnpayIpnIsAcceptedAnonymously() throws Exception {
        when(payments.acceptCallback(eq("vnpay"), anyMap())).thenReturn(CallbackResult.APPLIED);
        mvc.perform(get("/payment/callback/vnpay").param("vnp_TxnRef", "HSF1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("00"));
    }

    @Test
    void zaloPayCallbackIsAcceptedWithoutCsrf() throws Exception {
        when(gateway.readCallback(any(), any(), any())).thenReturn(new CallbackVerdict(false, null));
        mvc.perform(post("/payment/zalopay/callback").contentType("application/json")
                        .content("{\"data\":\"x\",\"mac\":\"y\",\"type\":1}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.return_code").value(-1));
    }

    @Test
    void oldApiCallbackPathsAreGone() throws Exception {
        mvc.perform(get("/api/v1/integrations/payments/vnpay/callback")).andExpect(status().is3xxRedirection());
        mvc.perform(post("/api/payments/zalopay/callback").contentType("application/json").content("{}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(payments, gateway);
    }
}
