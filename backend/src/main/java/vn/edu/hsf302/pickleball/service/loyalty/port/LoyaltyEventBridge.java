package vn.edu.hsf302.pickleball.service.loyalty.port;

import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyLedgerStore;
import vn.edu.hsf302.pickleball.service.booking.port.LoyaltyEventPort;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyEffects;

/**
 * Real LoyaltyEventPort. @Primary so BookingService receives it instead of the logging stub, without changing
 * either of them. Runs in the check-out transaction after the Orders were marked completed.
 */
@Primary
@Component
class LoyaltyEventBridge implements LoyaltyEventPort {
    private final LoyaltyLedgerStore ledger;
    private final LoyaltyEffects effects;

    LoyaltyEventBridge(LoyaltyLedgerStore ledger, LoyaltyEffects effects) {
        this.ledger = ledger;
        this.effects = effects;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void onBookingCompleted(long bookingId) {
        for (long orderId : ledger.completedOrdersOfBooking(bookingId)) {
            effects.awardIfEligible(orderId);
        }
    }
}
