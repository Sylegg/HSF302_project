package vn.edu.hsf302.pickleball.service.loyalty.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyLedgerStore;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyEffects;

@Service
public class LoyaltyEffectsImpl implements LoyaltyEffects {
    /** DEC-022: one point per full 10,000 VND actually paid after the voucher discount. */
    static final BigDecimal VND_PER_POINT = new BigDecimal("10000");

    private static final Logger LOG = LoggerFactory.getLogger(LoyaltyEffectsImpl.class);

    private final LoyaltyLedgerStore ledger;
    private final LoyaltyStore store;

    public LoyaltyEffectsImpl(LoyaltyLedgerStore ledger, LoyaltyStore store) {
        this.ledger = ledger;
        this.store = store;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public AwardResult awardIfEligible(long orderId) {
        var source = ledger.awardSource(orderId).orElse(null);
        if (source == null || source.customerAccountId() == null || !"completed".equals(source.orderStatus())
                || !"VND".equals(source.currency())) {
            return new AwardResult(false, 0);
        }
        long customerId = source.customerAccountId();
        if (!store.lockActiveCustomer(customerId) || ledger.awardExists(orderId)) return new AwardResult(false, 0);
        source = ledger.awardSource(orderId).orElse(null);
        if (source == null) return new AwardResult(false, 0);
        int points = points(source.netPaid());
        if (points <= 0) return new AwardResult(false, 0);
        ledger.insertAward(customerId, orderId, points);
        return new AwardResult(true, points);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public AdjustmentResult adjustForRefund(long orderId, long refundId) {
        var source = ledger.awardSource(orderId).orElse(null);
        if (source == null || source.customerAccountId() == null || !"VND".equals(source.currency())) {
            return new AdjustmentResult(0, 0);
        }
        long customerId = source.customerAccountId();
        store.lockActiveCustomer(customerId);
        if (!ledger.awardExists(orderId) || ledger.adjustmentExists(customerId, refundId)) {
            return new AdjustmentResult(0, 0);
        }
        int required = deduction(ledger.netAwarded(orderId), source.netPaid());
        if (required <= 0) return new AdjustmentResult(0, 0);
        int deducted = (int) Math.min(required, Math.max(0, ledger.balance(customerId)));
        if (deducted > 0) ledger.insertRefundAdjustment(customerId, orderId, refundId, deducted);
        if (deducted < required) {
            LOG.warn("Refund {} on order {}: {} point(s) could not be deducted from customer {} (balance too low); "
                    + "manual handling required", refundId, orderId, required - deducted, customerId);
        }
        return new AdjustmentResult(required, deducted);
    }

    static int points(BigDecimal netPaid) {
        if (netPaid == null || netPaid.signum() <= 0) return 0;
        return netPaid.divide(VND_PER_POINT, 0, RoundingMode.DOWN).intValueExact();
    }

    /** Points to take back so the Order keeps only what the remaining net paid amount earns. */
    static int deduction(int netAwarded, BigDecimal remainingNetPaid) {
        return Math.max(0, netAwarded - points(remainingNetPaid));
    }
}
