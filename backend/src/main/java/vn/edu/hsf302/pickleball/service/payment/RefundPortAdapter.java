package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.service.booking.port.RefundPort;

/**
 * Real RefundPort. @Primary so BookingService receives it instead of the logging stub. The refund request is
 * stored in the cancellation transaction and waits for Admin approval (UC-028); the reason is not persisted
 * because financial_transaction has no column for it.
 */
@Primary
@Component
class RefundPortAdapter implements RefundPort {
    private final RefundLedger ledger;

    RefundPortAdapter(RefundLedger ledger) {
        this.ledger = ledger;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void requestRefund(long bookingId, BigDecimal amount, String reason) {
        ledger.requestForBooking(bookingId, amount);
    }
}
