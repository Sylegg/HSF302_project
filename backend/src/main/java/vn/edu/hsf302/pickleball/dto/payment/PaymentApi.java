package vn.edu.hsf302.pickleball.dto.payment;

/** JSON contract of the Payment module. IDs travel as strings (BIGINT safe) and money as decimal strings. */
public final class PaymentApi {
    private PaymentApi() {}

    public record ReconciliationView(String transactionId, String orderId, String observedAmount, String currency,
                                     String reconciliationStatus, String channel, boolean canRecheck,
                                     java.time.Instant recordedAt, String verificationStatus) {}
}
