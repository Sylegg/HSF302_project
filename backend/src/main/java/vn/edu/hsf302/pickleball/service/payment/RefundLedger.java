package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.TransactionRow;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyEffects;
import vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.RefundDescriptor;

/**
 * Transactional half of UC-028. Every write locks the Order first, then the refund row. The refund ceiling counts
 * completed refunds at their observed amount and open ones at the requested amount (SERVICE_CONTRACTS).
 */
@Service
public class RefundLedger {
    private static final Logger LOG = LoggerFactory.getLogger(RefundLedger.class);
    static final Duration REJECT_SETTLE_TIME = Duration.ofMinutes(15);

    private final PaymentLedgerStore ledger;
    private final VoucherPaymentPort voucherPayments;
    private final LoyaltyEffects loyalty;

    public RefundLedger(PaymentLedgerStore ledger, VoucherPaymentPort voucherPayments, LoyaltyEffects loyalty) {
        this.ledger = ledger;
        this.voucherPayments = voucherPayments;
        this.loyalty = loyalty;
    }

    /** Result of the approval step; descriptor is set only for the first approval of a gateway receipt. */
    public record Approval(RefundView view, RefundDescriptor gatewayRefund) {}

    @Transactional(readOnly = true)
    public PageView<RefundView> list(PageQuery page) {
        var items = ledger.refunds(page.page(), page.size()).stream().map(RefundLedger::view).toList();
        return new PageView<>(items, page.page(), page.size(), ledger.countRefunds());
    }

    @Transactional(readOnly = true)
    public List<RefundView> mine(long orderId, long customerId) {
        ledger.findOrder(orderId).filter(o -> Long.valueOf(customerId).equals(o.customerAccountId()))
                .orElseThrow(ContractException::notFound);
        return ledger.refundsForOrder(orderId).stream().map(row -> view(row, "customer".equals(row.refundSource()))).toList();
    }

    @Transactional
    public RefundView request(long orderId, BigDecimal requestedAmount, String reason, Long customerId) {
        ledger.lockOrder(orderId).filter(o -> customerId == null || customerId.equals(o.customerAccountId()))
                .orElseThrow(ContractException::notFound);
        long receiptId = ledger.collectionOf(orderId)
                .orElseThrow(() -> ContractException.stateConflict("Order chưa có khoản thu hợp lệ để hoàn."));
        TransactionRow receipt = ledger.lockTransaction(receiptId).orElseThrow(ContractException::notFound);
        BigDecimal remaining = receipt.amountObserved().subtract(ledger.committedRefunds(receiptId));
        if (customerId != null && ledger.openRefunds(receiptId) > 0) {
            throw ContractException.stateConflict("Đơn này đã có yêu cầu hoàn tiền đang xử lý.");
        }
        BigDecimal amount = requestedAmount == null ? remaining : requestedAmount;
        if (remaining.signum() <= 0) throw ContractException.stateConflict("Order không còn số tiền đủ điều kiện hoàn.");
        if (amount.signum() <= 0 || amount.compareTo(remaining) > 0) {
            throw ContractException.validation("Số tiền hoàn phải dương và không vượt " + remaining.toPlainString()
                    + " " + receipt.currency() + ".");
        }
        long refundId = ledger.insertRefund(receiptId, orderId, amount, receipt.currency(),
                customerId == null ? "admin" : "customer", reason);
        return view(ledger.findTransaction(refundId).orElseThrow());
    }

    /** Missing payment data must roll back cancellation instead of silently losing a refund. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void requestForBooking(long bookingId, BigDecimal amount, String reason) {
        long orderId = ledger.principalOrderOfBooking(bookingId).orElseThrow(() ->
                ContractException.stateConflict("Chưa tìm thấy đơn đã thu. Vui lòng liên hệ quầy trước khi hủy."));
        ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        long receiptId = ledger.collectionOf(orderId).orElseThrow(() ->
                ContractException.stateConflict("Chưa xác minh được biên nhận. Vui lòng liên hệ quầy trước khi hủy."));
        TransactionRow receipt = ledger.lockTransaction(receiptId).orElseThrow(ContractException::notFound);
        BigDecimal remaining = receipt.amountObserved().subtract(ledger.committedRefunds(receiptId));
        BigDecimal requested = amount == null ? remaining : amount.min(remaining);
        if (requested.signum() <= 0) {
            LOG.info("Refund for booking {} skipped: nothing left to refund on order {}", bookingId, orderId);
            return;
        }
        ledger.insertRefund(receiptId, orderId, requested, receipt.currency(), "booking",
                reason == null || reason.isBlank() ? "Hủy lịch đủ điều kiện hoàn tiền" : reason.strip());
    }

    @Transactional
    public Approval approve(long refundId, long adminAccountId, String adminLabel) {
        TransactionRow refund = refundRow(refundId);
        long orderId = orderOf(refund);
        ledger.lockOrder(orderId);
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.rejected()) throw ContractException.stateConflict("Yêu cầu hoàn đã bị từ chối.");
        boolean first = ledger.approveRefund(refundId, adminAccountId);
        TransactionRow receipt = ledger.findTransaction(refund.originalCollectionId()).orElseThrow();
        RefundDescriptor descriptor = null;
        if (first && receipt.providerScope() != null && receipt.attemptId() != null) {
            var attempt = ledger.findAttemptById(receipt.attemptId()).orElseThrow();
            boolean full = refund.requestedRefundAmount().compareTo(receipt.amountObserved()) == 0
                    && ledger.completedRefunds(receipt.transactionId()).signum() == 0;
            descriptor = new RefundDescriptor(refundId, attempt.providerReference(), receipt.externalReference(),
                    refund.requestedRefundAmount(), full, attempt.requestedAt(), adminLabel);
        }
        return new Approval(view(ledger.findTransaction(refundId).orElseThrow()), descriptor);
    }

    /**
     * Gateway lookup data for a refund; null for receipts collected at the venue. The provider reports refunds
     * per payment, not per refundId, so a lookup is attributable only while this is the sole refund ever opened on
     * the receipt.
     */
    public record GatewayLookup(RefundDescriptor descriptor, boolean attributable) {}

    @Transactional(readOnly = true)
    public GatewayLookup gatewayLookup(long refundId) {
        TransactionRow refund = refundRow(refundId);
        TransactionRow receipt = ledger.findTransaction(refund.originalCollectionId()).orElseThrow();
        if (receipt.providerScope() == null || receipt.attemptId() == null) return null;
        var attempt = ledger.findAttemptById(receipt.attemptId()).orElseThrow();
        boolean full = refund.requestedRefundAmount().compareTo(receipt.amountObserved()) == 0;
        boolean attributable = !refund.completed() && ledger.openRefunds(receipt.transactionId()) == 1
                && ledger.completedRefunds(receipt.transactionId()).signum() == 0;
        return new GatewayLookup(new RefundDescriptor(refundId, attempt.providerReference(),
                receipt.externalReference(), refund.requestedRefundAmount(), full, attempt.requestedAt(), null),
                attributable);
    }

    /**
     * Admin declines a refund that was not paid out. Completed refunds cannot be rejected. An approved gateway refund
     * may be rejected only after it settled into reconciliation and stayed there for REJECT_SETTLE_TIME, so a call to
     * the provider that is still in flight cannot race with the rejection.
     */
    @Transactional
    public RefundView reject(long refundId, String evidence) {
        TransactionRow refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund));
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.completed()) throw ContractException.stateConflict("Khoản hoàn đã hoàn tất, không thể từ chối.");
        if (refund.rejected()) return view(refund);
        TransactionRow receipt = ledger.findTransaction(refund.originalCollectionId()).orElseThrow();
        if (refund.approvedAt() != null && receipt.providerScope() != null) {
            Instant now = ledger.nowUtc().toInstant(ZoneOffset.UTC);
            boolean settled = "pending".equals(refund.reconciliationStatus())
                    && refund.approvedAt().plus(REJECT_SETTLE_TIME).isBefore(now);
            if (!settled) {
                throw ContractException.stateConflict("Lệnh hoàn qua cổng có thể còn đang xử lý. Vui lòng thử lại sau.");
            }
        }
        ledger.markRefundRejected(refundId, evidence);
        return view(ledger.findTransaction(refundId).orElseThrow());
    }

    /**
     * Records a successful refund once, with its effects: points adjusted to the remaining net paid amount, then
     * the voucher restored only when this single refund returns the whole receipt (partial refunds never restore
     * it, OQ-011 decision for this release). Points before voucher keeps the Account → voucher lock order.
     */
    @Transactional
    public RefundView complete(long refundId, BigDecimal amount, String evidence, String providerScope,
                               String externalReference) {
        TransactionRow refund = refundRow(refundId);
        long orderId = orderOf(refund);
        ledger.lockOrder(orderId);
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.completed()) return view(refund);
        if (refund.approvedAt() == null) throw ContractException.stateConflict("Yêu cầu hoàn chưa được Admin duyệt.");
        if (refund.rejected()) {
            ledger.markRefundPendingReconciliation(refundId, evidence);
            LOG.error("Refund {} was rejected but the provider reports it paid out; moved to reconciliation", refundId);
            return view(ledger.findTransaction(refundId).orElseThrow());
        }
        BigDecimal completed = amount == null ? refund.requestedRefundAmount() : amount;
        if (completed.compareTo(refund.requestedRefundAmount()) != 0) {
            ledger.markRefundPendingReconciliation(refundId, evidence);
            LOG.warn("Refund {} amount {} differs from the approved {}; moved to reconciliation", refundId, completed,
                    refund.requestedRefundAmount());
            return view(ledger.findTransaction(refundId).orElseThrow());
        }
        ledger.completeRefund(refundId, completed, evidence, providerScope, externalReference);
        TransactionRow receipt = ledger.findTransaction(refund.originalCollectionId()).orElseThrow();
        loyalty.adjustForRefund(orderId, refundId);
        if (completed.compareTo(receipt.amountObserved()) == 0) {
            voucherPayments.restoreEligible(orderId, refundId);
        }
        return view(ledger.findTransaction(refundId).orElseThrow());
    }

    @Transactional
    public RefundView markGatewayResult(long refundId, boolean rejected, String evidence) {
        TransactionRow refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund));
        if (rejected) ledger.markRefundRejected(refundId, evidence);
        else ledger.markRefundPendingReconciliation(refundId, evidence);
        return view(ledger.findTransaction(refundId).orElseThrow());
    }

    @Transactional(readOnly = true)
    public RefundView read(long refundId) {
        return view(refundRow(refundId));
    }

    private TransactionRow refundRow(long refundId) {
        var row = ledger.findTransaction(refundId).orElseThrow(ContractException::notFound);
        if (!row.refund()) throw ContractException.notFound();
        return row;
    }

    private long orderOf(TransactionRow refund) {
        if (refund.contextOrderId() != null) return refund.contextOrderId();
        return ledger.orderOfCollection(refund.originalCollectionId()).orElseThrow(ContractException::notFound);
    }

    /** Outcome derived from approval, completion evidence and reconciliation. */
    static String outcome(TransactionRow refund) {
        if (refund.completed()) return "completed";
        if ("pending".equals(refund.reconciliationStatus())) return "reconciliation";
        if (refund.rejected()) return "rejected";
        if (refund.approvedAt() != null) return "approved";
        return "requested";
    }

    static RefundView view(TransactionRow refund) {
        return view(refund, true);
    }

    private static RefundView view(TransactionRow refund, boolean showReason) {
        return new RefundView(Long.toString(refund.transactionId()),
                refund.contextOrderId() == null ? null : refund.contextOrderId().toString(),
                refund.requestedRefundAmount() == null ? null : refund.requestedRefundAmount().toPlainString(),
                refund.completed() && refund.amountObserved() != null ? refund.amountObserved().toPlainString() : null,
                refund.currency(), outcome(refund), refund.refundSource(), showReason ? refund.refundReason() : null,
                refund.recordedAt());
    }
}
