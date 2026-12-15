package vn.edu.hsf302.pickleball.service.booking.port;

/**
 * Records the money behind a Booking collection (payment attempt, receipt and order_collection) in the caller's
 * transaction. Called after the Booking lock and before the principal Order is marked collected.
 */
public interface CollectionLedgerPort {
    void recordCollection(long bookingId, String channel, String evidence);
}
