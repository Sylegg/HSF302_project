package vn.edu.hsf302.pickleball.service.booking.port;

import java.math.BigDecimal;

/** Hands a refund over to UC-028 (Finance). Booking never moves money itself. */
public interface RefundPort {
    void requestRefund(long bookingId, BigDecimal amount, String reason);
}
