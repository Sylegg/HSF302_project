package vn.edu.hsf302.pickleball.dto.payment;

import java.time.Instant;

/** JSON contract of UC-025, UC-026 and UC-028. IDs travel as strings and money as decimal strings. */
public final class PaymentOperationsApi {
    private PaymentOperationsApi() {}

    /** bankCode selects a VNPay sandbox card method: NCB, VNBANK or INTCARD. Blank leaves the choice on VNPay. */
    public record PaymentAttemptRequest(String requestReference, String bankCode) {}

    public record PaymentStartView(String attemptId, String orderId, String attemptStatus, String redirectUrl) {}

    public record PaymentStatusView(String orderId, String orderStatus, String collectionStatus, String attemptStatus,
                                    String bookingStatus, Instant holdExpiresAt) {}

    public record VenueCollectionRequest(String requestReference, String channel, String observedAmount,
                                         String currency, String evidenceRef) {}

    public record RefundRequest(String reason, String requestedAmount) {}

    public record RefundResultRequest(String evidenceRef) {}

    public record RefundView(String refundId, String orderId, String requestedAmount, String completedAmount,
                             String currency, String outcome, String source, String reason, Instant requestedAt) {}
}
