package vn.edu.hsf302.pickleball.service.booking.port;

/** Notifies Loyalty after a Booking is completed (check-out). */
public interface LoyaltyEventPort {
    void onBookingCompleted(long bookingId);
}
