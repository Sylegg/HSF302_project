package vn.edu.hsf302.pickleball.support.stub;

import java.math.BigDecimal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import vn.edu.hsf302.pickleball.service.booking.port.LoyaltyEventPort;
import vn.edu.hsf302.pickleball.service.booking.port.RefundPort;

/**
 * Temporary implementations of the ports owned by other modules (Finance, Loyalty).
 * Replace these beans when the real modules exist; BookingService does not change.
 */
@Configuration
public class BookingPortStubs {
    private static final Logger LOG = LoggerFactory.getLogger(BookingPortStubs.class);

    @Bean
    RefundPort loggingRefundPort() {
        return (long bookingId, BigDecimal amount, String reason) ->
                LOG.info("Refund requested for booking {}: {} VND ({}) (stub, handled by UC-028)", bookingId, amount, reason);
    }

    @Bean
    LoyaltyEventPort noopLoyaltyEventPort() {
        return bookingId -> LOG.info("Loyalty event: booking {} completed (stub)", bookingId);
    }
}
