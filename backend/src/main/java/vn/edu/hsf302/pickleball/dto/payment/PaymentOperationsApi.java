package vn.edu.hsf302.pickleball.dto.payment;

import java.time.Instant;

/** JSON contract of UC-025, UC-026 and UC-028. IDs travel as strings and money as decimal strings. */
public final class PaymentOperationsApi {
    private PaymentOperationsApi() {}

    /** bankCode selects a VNPay sandbox card method: NCB, VNBANK or INTCARD. Blank leaves the choice on VNPay. */
    public record PaymentAttemptRequest(String requestReference, String bankCode) {}

    public record PaymentStartView(String attemptId, String orderId, String attemptStatus, String redirectUrl) {}

    public record PaymentStatusView(String orderId, String orderStatus, String collectionStatus, String attemptStatus,
                                    String bookingStatus, Instant holdExpiresAt, String onlineProvider) {}

    public record VenueCollectionRequest(String requestReference, String channel, String observedAmount,
                                         String currency, String evidenceRef) {}

    public record Payout(String method, String bank, String account, String holder) {}
    public record Pickup(String branch, String address, boolean transferAvailable) {}
    public record RefundRequest(String reason, String requestedAmount, Payout payout) {
        public RefundRequest(String reason, String requestedAmount) { this(reason, requestedAmount, null); }
    }
    public record PayoutSummary(String method, String suffix, String rejectionReason, Instant processedAt,
                                Long processedBy, String proof, Instant approvedAt, Long approvedBy,
                                String conversionReference, Instant convertedAt, Long convertedBy) {}

    public record ManualConversion(Payout payout, String reference, boolean confirmedClosedUnpaid) {}
    public record RefundResultRequest(String evidenceRef, boolean cashPaid) {
        public RefundResultRequest(String evidenceRef) { this(evidenceRef, false); }
    }

    public record RefundView(String refundId, String orderId, String requestedAmount, String completedAmount,
                             String currency, String outcome, String source, String reason, Instant requestedAt,
                             String notice, PayoutSummary payout) {
        public RefundView withNotice(String message) {
            return new RefundView(refundId, orderId, requestedAmount, completedAmount, currency, outcome,
                    source, reason, requestedAt, message, payout);
        }
    }
}
