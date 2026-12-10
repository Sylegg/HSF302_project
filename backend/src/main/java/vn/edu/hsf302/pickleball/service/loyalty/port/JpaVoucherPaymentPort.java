package vn.edu.hsf302.pickleball.service.loyalty.port;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.payment.FinancialTransaction;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherUsageRepository;
import vn.edu.hsf302.pickleball.repository.payment.FinancialTransactionRepository;
import vn.edu.hsf302.pickleball.repository.payment.OrderCollectionRepository;

@Component
class JpaVoucherPaymentPort implements VoucherPaymentPort {
    private final VoucherUsageRepository usages;
    private final VoucherRepository vouchers;
    private final FinancialTransactionRepository transactions;
    private final OrderCollectionRepository collections;
    private final LoyaltyStore store;

    JpaVoucherPaymentPort(VoucherUsageRepository usages, VoucherRepository vouchers,
                          FinancialTransactionRepository transactions, OrderCollectionRepository collections,
                          LoyaltyStore store) {
        this.usages = usages;
        this.vouchers = vouchers;
        this.transactions = transactions;
        this.collections = collections;
        this.store = store;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean consumeHeld(long orderId) {
        var held = usages.lockByOrder(orderId, UsageStatus.HELD.code());
        held.ifPresent(usage -> usage.consume(store.nowUtc()));
        return held.isPresent();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean releaseHeld(long orderId) {
        var held = usages.lockByOrder(orderId, UsageStatus.HELD.code());
        held.ifPresent(usage -> usage.release(store.nowUtc()));
        return held.isPresent();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean restoreEligible(long orderId, long refundId) {
        FinancialTransaction refund = transactions.findById(refundId).orElseThrow(ContractException::notFound);
        var collection = collections.findById(orderId).orElseThrow(ContractException::notFound);
        if (!refund.isCompletedRefund() || refund.getOriginalCollectionId() == null
                || refund.getOriginalCollectionId() != collection.getFinancialTransactionId()) {
            throw ContractException.stateConflict("Khoản hoàn chưa hoàn tất hoặc không thuộc Order này.");
        }
        var used = usages.lockByOrder(orderId, UsageStatus.USED.code());
        if (used.isEmpty() || usages.existsByRestoredFromRefundId(refundId)) return false;
        var voucher = vouchers.lockById(used.get().getVoucherId()).orElseThrow(ContractException::notFound);
        var now = store.nowUtc();
        if (voucher.isExpired(now)) return false;
        used.get().restore(refundId, now);
        return true;
    }
}
