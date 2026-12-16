package vn.edu.hsf302.pickleball.service.payment.gateway;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

/**
 * Provider adapter. Calls run outside database transactions; the adapter only signs, sends and verifies data and
 * never writes the ledger or decides Booking state.
 */
public interface PaymentGateway {
    String scope();

    boolean enabled();

    /** Builds the signed redirect URL for a stored attempt. */
    String start(AttemptDescriptor attempt);

    /**
     * Same redirect, with a VNPay method code such as NCB or INTCARD so the sandbox opens that card form.
     * A blank code leaves the method choice on the provider page.
     */
    default String start(AttemptDescriptor attempt, String bankCode) {
        return start(attempt);
    }

    /** Returns a notice only when the provider signature is valid; otherwise null. */
    VerifiedPaymentNotice verify(Map<String, String> rawNotice);

    /** Server-to-server lookup of a payment. Returns an UNKNOWN outcome when the answer cannot be trusted. */
    VerifiedPaymentNotice query(AttemptDescriptor attempt);

    RefundResult refund(RefundDescriptor refund);

    /** Server-to-server lookup of whether the original payment was refunded at the provider. */
    RefundResult queryRefund(RefundDescriptor refund);

    record AttemptDescriptor(long attemptId, long orderId, String providerReference, BigDecimal amount,
                             String currency, Instant requestedAt, Instant expiresAt, String clientIp) {}

    enum Outcome { SUCCEEDED, FAILED, NOT_FOUND, UNKNOWN }

    record VerifiedPaymentNotice(String providerScope, String attemptReference, String externalTransactionReference,
                                 Outcome outcome, BigDecimal observedAmount, String currency, Instant occurredAt,
                                 String evidenceRef) {}

    record RefundDescriptor(long refundId, String providerReference, String externalTransactionReference,
                            BigDecimal amount, boolean full, Instant originalRequestedAt, String createdBy) {}

    record RefundResult(Outcome outcome, String externalReference, BigDecimal amount, String evidenceRef,
                        String notice) {
        public RefundResult(Outcome outcome, String externalReference, BigDecimal amount, String evidenceRef) {
            this(outcome, externalReference, amount, evidenceRef, null);
        }
    }
}
