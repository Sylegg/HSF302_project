package vn.edu.hsf302.pickleball.service.booking.port;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Principal Order of a Booking (owned by the Order/Payment module). Every method joins the caller's
 * transaction and must be called after the Booking row is locked (lock order Booking → Order).
 */
public interface OrderBookingPort {
    long createForBooking(long bookingId, long branchId, Long customerAccountId, Long createdByAccountId,
                          String guestName, String guestPhone, BigDecimal amount);

    void updateAmount(long bookingId, BigDecimal amount);

    /** Cancels an uncollected principal Order. A collected Order is left for refunds. */
    void cancelForBooking(long bookingId);

    /** Records that the court fee was collected (online gateway or front desk). */
    void markCollected(long bookingId);

    void markCompleted(long bookingId);

    Optional<OrderInfo> find(long bookingId);

    record OrderInfo(long orderId, String status, BigDecimal amountDue, String currency) {
        public boolean collected() { return "collected".equals(status) || "completed".equals(status); }
    }
}
