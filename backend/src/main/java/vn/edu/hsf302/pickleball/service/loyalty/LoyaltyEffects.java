package vn.edu.hsf302.pickleball.service.loyalty;

/**
 * Point side effects of Order and Payment transactions (DEC-022). Both run inside the caller's transaction and are
 * idempotent per Order (award) and per refund (adjustment).
 */
public interface LoyaltyEffects {
    /** Awards floor(net paid / 10,000 VND) points once the Order is collected and completed. */
    AwardResult awardIfEligible(long orderId);

    /**
     * Reduces the Order's award to what the remaining net paid amount earns. The deduction is capped at the
     * current balance so the balance never goes negative; the uncovered part is reported for manual handling.
     */
    AdjustmentResult adjustForRefund(long orderId, long refundId);

    record AwardResult(boolean awarded, int points) {}

    record AdjustmentResult(int required, int deducted) {
        public int shortfall() { return required - deducted; }
    }
}
