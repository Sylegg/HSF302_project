package vn.edu.hsf302.pickleball.service.booking;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Expires online holds that passed their 15-minute deadline: Booking → expired, courts released, Order
 * cancelled. Each Booking is handled in its own transaction so one failure does not block the others.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "booking.expiry-job.enabled", havingValue = "true", matchIfMissing = true)
class BookingExpiryJob {
    private static final Logger LOG = LoggerFactory.getLogger(BookingExpiryJob.class);
    private final BookingService bookings;
    private final BookingRetry retry;

    BookingExpiryJob(BookingService bookings, BookingRetry retry) {
        this.bookings = bookings;
        this.retry = retry;
    }

    @Scheduled(fixedDelayString = "${booking.expiry-job.delay-ms:60000}", initialDelay = 30000)
    void expireHeldBookings() {
        try {
            for (long id : bookings.expiredHeldIds()) {
                try {
                    if (retry.run(() -> bookings.expireOne(id))) LOG.info("Booking {} expired (hold timeout)", id);
                } catch (RuntimeException ex) {
                    LOG.warn("Could not expire booking {}: {}", id, ex.getMessage());
                }
            }
        } catch (RuntimeException ex) {
            LOG.warn("Booking expiry job skipped: {}", ex.getMessage());
        }
    }
}
