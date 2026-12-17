package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.Optional;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PayoutSummary;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Pickup;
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
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayReferences;

/**
 * Transactional half of UC-028. Every write locks the Order first, then the refund row. The refund ceiling counts
 * completed refunds at their observed amount and open ones at the requested amount (SERVICE_CONTRACTS).
 */
@Service
public class RefundLedger {
    private static final Logger LOG = LoggerFactory.getLogger(RefundLedger.class);
    private final PayoutCipher cipher;

    private final PaymentLedgerStore ledger;
    private final VoucherPaymentPort voucherPayments;
    private final LoyaltyEffects loyalty;

    public RefundLedger(PaymentLedgerStore ledger, VoucherPaymentPort voucherPayments, LoyaltyEffects loyalty, PayoutCipher cipher) {
        this.cipher = cipher;
        this.ledger = ledger;
        this.voucherPayments = voucherPayments;
        this.loyalty = loyalty;
    }

    public Pickup pickup(long orderId, Long customerId) {
        return pickup(orderId, customerId, null);
    }

    public Pickup pickup(long orderId, Long customerId, Long branchId) {
        var order = ledger.findOrder(orderId).filter(o ->
                        (customerId == null || customerId.equals(o.customerAccountId()))
                        && (branchId == null || Long.valueOf(o.branchId()).equals(branchId)))
                .orElseThrow(ContractException::notFound);
        return ledger.pickup(order.branchId(), cipher.enabled());
    }

    public Payout recipient(long refundId) {
        var row = refundRow(refundId);
        if (!"transfer".equals(row.payout().method()) || row.completed() || row.rejected()) {
            throw ContractException.notFound();
        }
        return cipher.decrypt(refundId, ledger.recipient(refundId));
    }

    @Transactional
    public RefundView choose(long orderId, long refundId, long customerId, Payout payout) {
        ledger.lockOrder(orderId).filter(o -> Long.valueOf(customerId).equals(o.customerAccountId()))
                .orElseThrow(ContractException::notFound);
        var row = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (!row.refund() || !Long.valueOf(orderId).equals(row.contextOrderId())
                || "admin".equals(row.refundSource())) throw ContractException.notFound();
        setPayout(refundId, payout);
        return view(refundRow(refundId), false);
    }

    @Transactional
    public RefundView convert(long id, long actor, String reference, Payout payout) {
        var refund = refundRow(id);
        long orderId = orderOf(refund);
        ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        var row = ledger.lockTransaction(id).orElseThrow(ContractException::notFound);
        if (!"legacy_gateway".equals(row.payout().method()) || !"pending".equals(row.reconciliationStatus())
                || row.completed() || row.rejected() || row.approvedAt() == null) {
            throw ContractException.stateConflict("Chỉ chuyển được yêu cầu VNPay cũ đang đối soát.");
        }
        long receipt = ledger.collectionOf(orderId).orElseThrow(ContractException::notFound);
        var original = ledger.lockTransaction(receipt).orElseThrow(ContractException::notFound);
        if (!Long.valueOf(receipt).equals(row.originalCollectionId()) || !"vnpay".equals(original.providerScope())
                || ledger.openRefunds(receipt) != 1 || ledger.committedRefunds(receipt).compareTo(original.amountObserved()) > 0) {
            throw ContractException.stateConflict("Cần kiểm tra lại biên nhận và các khoản hoàn trên đơn.");
        }
        var target = destination(id, payout);
        if (!ledger.convertLegacy(id, actor, reference, payout.method(), target.recipient(), target.suffix())) {
            throw ContractException.stateConflict("Trạng thái khoản hoàn đã thay đổi. Hãy đối soát lại trước khi chi tiền.");
        }
        return view(refundRow(id));
    }

    private record Destination(byte[] recipient, String suffix) {}

    private Destination destination(long id, Payout payout) {
        if (payout != null && "cash".equals(payout.method())) return new Destination(null, null);
        RefundBanks.require(payout);
        return new Destination(cipher.encrypt(id, payout), payout.account().substring(payout.account().length() - 4));
    }

    private void setPayout(long id, Payout payout) {
        var target = destination(id, payout);
        if (!ledger.setPayout(id, payout.method(), target.recipient(), target.suffix())) {
            throw ContractException.stateConflict("Chỉ được chọn cách nhận tiền trước khi duyệt.");
        }
    }

    @Transactional(readOnly = true)
    public PageView<RefundView> list(PageQuery page) {
        var items = ledger.refunds(page.page(), page.size()).stream().map(RefundLedger::view).toList();
        return new PageView<>(items, page.page(), page.size(), ledger.countRefunds());
    }

    @Transactional(readOnly = true)
    public PageView<RefundView> listBranch(long branchId, PageQuery page) {
        var items = ledger.refundsForBranch(branchId, page.page(), page.size()).stream().map(RefundLedger::view).toList();
        return new PageView<>(items, page.page(), page.size(), ledger.countRefundsForBranch(branchId));
    }

    @Transactional(readOnly = true)
    public List<RefundView> mine(long orderId, long customerId) {
        ledger.findOrder(orderId).filter(o -> Long.valueOf(customerId).equals(o.customerAccountId()))
                .orElseThrow(ContractException::notFound);
        return ledger.refundsForOrder(orderId).stream().map(row -> view(row, false)).toList();
    }

    @Transactional
    public RefundView request(long orderId, BigDecimal requestedAmount, String reason, Long customerId, Payout payout) {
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
        if (payout != null) RefundBanks.require(payout);
        long refundId = ledger.insertRefund(receiptId, orderId, amount, receipt.currency(),
                customerId == null ? "admin" : "customer", reason);
        if (payout != null) setPayout(refundId, payout);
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

    /** Approved transfer plus the account the admin already paid. Email is sent by the caller after commit. */
    public record SettledRefund(RefundView view, Payout destination) {}

    /**
     * Approving means the bank transfer was already sent. The row is approved and completed together.
     * A transfer that was only approved by an older release can still be closed here.
     */
    @Transactional
    public SettledRefund settle(long refundId, long adminAccountId) {
        var row = lockManual(refundId);
        if (!"transfer".equals(row.payout().method())) {
            throw ContractException.validation("Cần ngân hàng, số tài khoản và tên chủ tài khoản trước khi duyệt.");
        }
        Payout destination = recipient(refundId);
        if (row.approvedAt() == null && !ledger.approveRefund(refundId, adminAccountId)) {
            throw ContractException.stateConflict("Không thể duyệt.");
        }
        String proof = String.format(Locale.ROOT, "CK-HT-%06d", refundId);
        try {
            if (!ledger.recordOperator(refundId, adminAccountId, proof, null)) {
                throw ContractException.stateConflict("Yêu cầu đã được ghi nhận.");
            }
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ContractException.stateConflict("Mã chứng từ đã dùng cho yêu cầu khác.");
        }
        return new SettledRefund(complete(refundId, null, proof, null, null), destination);
    }

    /** Staff or admin confirmation that cash was handed to the customer at the branch. */
    @Transactional
    public RefundView confirmCash(long refundId, long branchId, long actorId) {
        var row = lockManual(refundId);
        var order = ledger.findOrder(orderOf(row)).orElseThrow(ContractException::notFound);
        if (order.branchId() != branchId) throw ContractException.notFound();
        if (row.payout() == null || !"cash".equals(row.payout().method())) {
            throw ContractException.validation("Chỉ xác nhận tiền mặt cho yêu cầu nhận tại chi nhánh.");
        }
        if (row.approvedAt() == null && !ledger.approveRefund(refundId, actorId)) {
            throw ContractException.stateConflict("Không thể xác nhận.");
        }
        String proof = String.format(Locale.ROOT, "PC-HT-%06d", refundId);
        try {
            if (!ledger.recordOperator(refundId, actorId, proof, null)) {
                throw ContractException.stateConflict("Yêu cầu đã được ghi nhận.");
            }
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ContractException.stateConflict("Mã chứng từ đã dùng cho yêu cầu khác.");
        }
        return complete(refundId, null, proof, null, null);
    }

    @Transactional
    public RefundView rejectCashAtBranch(long refundId, long branchId, String reason, long actorId) {
        var row = refundRow(refundId);
        var order = ledger.findOrder(orderOf(row)).orElseThrow(ContractException::notFound);
        if (order.branchId() != branchId) throw ContractException.notFound();
        if (row.payout() == null || !"cash".equals(row.payout().method())) {
            throw ContractException.validation("Nhân viên chỉ từ chối yêu cầu nhận tiền mặt tại chi nhánh.");
        }
        return reject(refundId, reason, actorId);
    }

    private TransactionRow lockManual(long refundId) {
        var refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund)).orElseThrow(ContractException::notFound);
        var row = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (row.completed() || row.rejected() || "pending".equals(row.reconciliationStatus())
                || !List.of("cash", "transfer").contains(row.payout().method())) {
            throw ContractException.stateConflict("Yêu cầu đã kết thúc hoặc cần đối soát riêng.");
        }
        return row;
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
        if (!"legacy_gateway".equals(refund.payout().method())) return null;
        TransactionRow receipt = ledger.findTransaction(refund.originalCollectionId()).orElseThrow();
        if (receipt.providerScope() == null || receipt.attemptId() == null
                || "zalopay".equals(receipt.providerScope())) return null;
        var attempt = ledger.findAttemptById(receipt.attemptId()).orElseThrow();
        boolean full = refund.requestedRefundAmount().compareTo(receipt.amountObserved()) == 0;
        boolean attributable = !refund.completed() && ledger.openRefunds(receipt.transactionId()) == 1
                && ledger.completedRefunds(receipt.transactionId()).signum() == 0;
        return new GatewayLookup(new RefundDescriptor(refundId, attempt.providerReference(),
                receipt.externalReference(), refund.requestedRefundAmount(), full, attempt.requestedAt(), null),
                attributable);
    }

    /**
     * Open ZaloPay refund ready to send or query. Empty when the receipt was not collected through ZaloPay.
     * {@code closed} is a finished row that must not fall through to a cash payout.
     */
    public record ZaloPayRefundCommand(String zpTransId, BigDecimal amount, String description,
                                      String merchantRefundId, boolean closed) {}

    @Transactional
    public Optional<ZaloPayRefundCommand> openZaloPayRefund(long refundId) {
        TransactionRow refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund)).orElseThrow(ContractException::notFound);
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.originalCollectionId() == null) return Optional.empty();
        TransactionRow receipt = ledger.lockTransaction(refund.originalCollectionId()).orElseThrow(ContractException::notFound);
        if ("zalopay".equals(receipt.providerScope()) && refund.payout() != null
                && "cash".equals(refund.payout().method()) && refund.approvedAt() == null
                && !refund.completed() && !refund.rejected() && ledger.assignZaloPayRefund(refundId)) {
            refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        }
        boolean gateway = "zalopay".equals(receipt.providerScope()) && refund.payout() != null
                && "legacy_gateway".equals(refund.payout().method());
        if (!gateway) return Optional.empty();
        if (refund.completed() || refund.rejected()) {
            return Optional.of(new ZaloPayRefundCommand(null, null, null, null, true));
        }
        if (receipt.externalReference() == null || receipt.externalReference().isBlank()) {
            throw ContractException.stateConflict("Biên nhận ZaloPay chưa có mã giao dịch để hoàn.");
        }
        return Optional.of(new ZaloPayRefundCommand(receipt.externalReference(),
                refund.requestedRefundAmount(), refundDescription(refund),
                ZaloPayReferences.merchantRefundId(refund.evidenceReference()), false));
    }

    @Transactional
    public boolean rememberZaloPayRefund(long refundId, String merchantRefundId) {
        TransactionRow refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund)).orElseThrow(ContractException::notFound);
        ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        return ledger.rememberZaloPayRefund(refundId, ZaloPayReferences.refundEvidence(merchantRefundId));
    }

    @Transactional
    public RefundView completeZaloPay(long refundId, long adminId, BigDecimal amount, String evidence,
                                     String externalReference) {
        TransactionRow refund = refundRow(refundId);
        ledger.lockOrder(orderOf(refund)).orElseThrow(ContractException::notFound);
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.approvedAt() == null && !ledger.approveRefund(refundId, adminId)) {
            throw ContractException.stateConflict("Không thể duyệt hoàn tiền ZaloPay.");
        }
        return complete(refundId, amount, evidence, "zalopay", externalReference);
    }

    private static String refundDescription(TransactionRow refund) {
        String reason = refund.refundReason() == null ? "" : refund.refundReason().strip().replaceAll("\\s+", " ");
        if (reason.isBlank()) reason = "Hoan tien";
        return reason.length() <= 100 ? reason : reason.substring(0, 100);
    }

    @Transactional
    public RefundView reject(long refundId, String reason, long adminId) {
        TransactionRow peek = refundRow(refundId);
        if (peek.payout() != null && "legacy_gateway".equals(peek.payout().method())
                && "zalopay".equals(peek.providerScope())
                && ZaloPayReferences.merchantRefundId(peek.evidenceReference()) == null) {
            ledger.lockOrder(orderOf(peek)).orElseThrow(ContractException::notFound);
            if (!ledger.rejectUnsentZaloPay(refundId, adminId, reason)) {
                throw ContractException.stateConflict("Chỉ từ chối được yêu cầu ZaloPay chưa gửi sang cổng.");
            }
            return view(refundRow(refundId));
        }
        var row = lockManual(refundId);
        if (row.approvedAt() != null || !ledger.recordOperator(refundId, adminId, null, reason)) {
            throw ContractException.stateConflict("Chỉ từ chối được yêu cầu đang chờ duyệt.");
        }
        ledger.markRefundRejected(refundId, reason);
        return view(refundRow(refundId));
    }

    @Transactional
    public RefundView paid(long id, long adminId, String proof, boolean cashPaid) {
        var row = lockManual(id);
        if (row.approvedAt() == null) throw ContractException.stateConflict("Cần duyệt trước khi trả tiền.");
        // Derive the voucher number from the locked refund, never from client input or a row count.
        if ("cash".equals(row.payout().method())) {
            if (!cashPaid || proof != null) {
                throw ContractException.validation("Hãy xác nhận đã trả tiền mặt. Hệ thống sẽ tự tạo số phiếu chi.");
            }
            proof = String.format(java.util.Locale.ROOT, "PC-HT-%06d", id);
        } else if (cashPaid || proof == null || proof.isBlank() || proof.length() > 160 || proof.length() < 3) {
            throw ContractException.validation("Nhập mã giao dịch ngân hàng từ 3 đến 160 ký tự.");
        }
        try {
            if (!ledger.recordOperator(id, adminId, proof, null)) throw ContractException.stateConflict("Đã ghi nhận.");
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ContractException.stateConflict("Mã chứng từ đã dùng cho yêu cầu khác.");
        }
        return complete(id, null, proof, null, null);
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
        if (providerScope != null && refund.payout() != null && !"legacy_gateway".equals(refund.payout().method())) {
            if (refund.payout().convertedAt() != null) ledger.markRefundPendingReconciliation(refundId, evidence);
            return view(refundRow(refundId));
        }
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
        if (!ledger.completeRefund(refundId, completed, evidence, providerScope, externalReference)) {
            throw ContractException.stateConflict("Không thể ghi nhận hoàn tiền. Vui lòng tải lại đơn.");
        }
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
        refund = ledger.lockTransaction(refundId).orElseThrow(ContractException::notFound);
        if (refund.completed() || !"legacy_gateway".equals(refund.payout().method())) return view(refund);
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
                refund.currency(), outcome(refund), refund.refundSource(), showReason || "customer".equals(refund.refundSource()) ? refund.refundReason() : null,
                refund.recordedAt(), null, summary(refund, showReason));
    }

    private static PayoutSummary summary(TransactionRow row, boolean admin) {
        var p = row.payout();
        if (p == null || admin) return p;
        return new PayoutSummary(p.method(), p.suffix(), p.rejectionReason(), p.processedAt(), null, null,
                p.approvedAt(), null, null, null, null);
    }
}
