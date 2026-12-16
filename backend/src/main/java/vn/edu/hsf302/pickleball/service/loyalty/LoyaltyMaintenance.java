package vn.edu.hsf302.pickleball.service.loyalty;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;

/** One transaction per Order for the loyalty background job. */
@Service
public class LoyaltyMaintenance {
    private final PaymentLedgerStore ledger;
    private final VoucherApplicationService vouchers;
    private final LoyaltyEffects effects;

    public LoyaltyMaintenance(PaymentLedgerStore ledger, VoucherApplicationService vouchers, LoyaltyEffects effects) {
        this.ledger = ledger;
        this.vouchers = vouchers;
        this.effects = effects;
    }

    /** Gives back the voucher held by a cancelled Order (expired hold or cancelled Booking). */
    @Transactional
    public boolean releaseForCancelledOrder(long orderId) {
        var order = ledger.lockOrder(orderId).orElse(null);
        if (order == null || !"cancelled".equals(order.orderStatus())) return false;
        return vouchers.releaseHeld(orderId);
    }

    /** Awards Orders completed outside the Booking check-out (additional and standalone Orders). */
    @Transactional
    public boolean award(long orderId) {
        if (ledger.lockOrder(orderId).isEmpty()) return false;
        return effects.awardIfEligible(orderId).awarded();
    }
}
