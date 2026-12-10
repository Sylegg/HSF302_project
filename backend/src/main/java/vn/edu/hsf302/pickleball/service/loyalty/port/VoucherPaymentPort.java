package vn.edu.hsf302.pickleball.service.loyalty.port;

/**
 * Voucher state changes driven by Payment, inside the caller's transaction (Propagation.MANDATORY). The caller has
 * already locked the Order, its financial transactions and the customer Account, in that order.
 */
public interface VoucherPaymentPort {
    /** held → used after a valid collection. Returns false when the Order has no held voucher. */
    boolean consumeHeld(long orderId);

    /** held → released after a failed collection, an expired hold or a cancelled Order. Points are not returned. */
    boolean releaseHeld(long orderId);

    /**
     * used → restored after a completed full refund, while the voucher is still valid. The caller decides that the
     * refund is full; points spent on the voucher are not returned. Returns false when nothing is restored.
     */
    boolean restoreEligible(long orderId, long refundId);
}
