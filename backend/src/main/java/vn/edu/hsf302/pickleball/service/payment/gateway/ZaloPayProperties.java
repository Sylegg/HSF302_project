package vn.edu.hsf302.pickleball.service.payment.gateway;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Sandbox credentials and URLs. Values come from the environment; nothing here is a secret. */
@ConfigurationProperties(prefix = "zalopay")
public class ZaloPayProperties {
    private int appId;
    private String key1 = "";
    private String key2 = "";
    private String createOrderUrl = "https://sb-openapi.zalopay.vn/v2/create";
    private String queryOrderUrl = "https://sb-openapi.zalopay.vn/v2/query";
    private String refundUrl = "https://sb-openapi.zalopay.vn/v2/refund";
    private String queryRefundUrl = "https://sb-openapi.zalopay.vn/v2/query_refund";
    private String callbackUrl = "";
    private String redirectUrl = "http://localhost:8080/payment/result";
    /** Dev-only. When the sandbox does not confirm, an admin confirmation is stored as a local success. */
    private boolean simulateRefundSuccess;

    public boolean enabled() {
        return appId > 0 && present(key1) && present(key2) && present(createOrderUrl) && present(queryOrderUrl)
                && present(refundUrl) && present(queryRefundUrl) && present(callbackUrl) && present(redirectUrl);
    }

    private static boolean present(String value) { return value != null && !value.isBlank(); }

    public int getAppId() { return appId; }
    public void setAppId(int appId) { this.appId = appId; }
    public String getKey1() { return key1; }
    public void setKey1(String key1) { this.key1 = key1; }
    public String getKey2() { return key2; }
    public void setKey2(String key2) { this.key2 = key2; }
    public String getCreateOrderUrl() { return createOrderUrl; }
    public void setCreateOrderUrl(String createOrderUrl) { this.createOrderUrl = createOrderUrl; }
    public String getQueryOrderUrl() { return queryOrderUrl; }
    public void setQueryOrderUrl(String queryOrderUrl) { this.queryOrderUrl = queryOrderUrl; }
    public String getRefundUrl() { return refundUrl; }
    public void setRefundUrl(String refundUrl) { this.refundUrl = refundUrl; }
    public String getQueryRefundUrl() { return queryRefundUrl; }
    public void setQueryRefundUrl(String queryRefundUrl) { this.queryRefundUrl = queryRefundUrl; }
    public String getCallbackUrl() { return callbackUrl; }
    public void setCallbackUrl(String callbackUrl) { this.callbackUrl = callbackUrl; }
    public String getRedirectUrl() { return redirectUrl; }
    public void setRedirectUrl(String redirectUrl) { this.redirectUrl = redirectUrl; }
    public boolean isSimulateRefundSuccess() { return simulateRefundSuccess; }
    public void setSimulateRefundSuccess(boolean simulateRefundSuccess) { this.simulateRefundSuccess = simulateRefundSuccess; }
}
