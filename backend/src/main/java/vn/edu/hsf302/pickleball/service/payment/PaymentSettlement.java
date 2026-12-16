package vn.edu.hsf302.pickleball.service.payment;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;
import vn.edu.hsf302.pickleball.entity.booking.BookingEvents;
import vn.edu.hsf302.pickleball.entity.booking.BookingHistory;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.TransactionRow;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;

/**
 * Applies verified payment results to the ledger. Lock order (TRANSACTIONS_AND_LOCKING): courts, coach and Booking
 * through BookingService.lock, then Order, attempt and financial rows, then the voucher. A receipt is credited only
 * when it is the first valid one for the Order, in the Order currency, equal to amount_due and, for an online
 * Booking, while every hold is still valid. Anything else keeps its evidence and goes to reconciliation.
 */
@Service
public class PaymentSettlement {
    private static final Logger LOG = LoggerFactory.getLogger(PaymentSettlement.class);

    public enum NoticeResult { APPLIED, DUPLICATE, RECONCILIATION_REQUIRED, FAILED_RECORDED, IGNORED }

    private final PaymentLedgerStore ledger;
    private final BookingService bookings;
    private final OrderBookingPort bookingOrders;
    private final OrderPaymentPort orderPayments;
    private final CoachSchedule coaches;
    private final BookingHistoryRepository histories;
    private final VoucherApplicationService vouchers;

    public PaymentSettlement(PaymentLedgerStore ledger, BookingService bookings, OrderBookingPort bookingOrders,
                             OrderPaymentPort orderPayments, CoachSchedule coaches, BookingHistoryRepository histories,
                             VoucherApplicationService vouchers) {
        this.ledger = ledger;
        this.bookings = bookings;
        this.bookingOrders = bookingOrders;
        this.orderPayments = orderPayments;
        this.coaches = coaches;
        this.histories = histories;
        this.vouchers = vouchers;
    }

    @Transactional
    public NoticeResult accept(VerifiedPaymentNotice notice) {
        if (notice == null || notice.outcome() == Outcome.UNKNOWN || notice.attemptReference() == null) {
            return NoticeResult.IGNORED;
        }
        var found = ledger.findAttemptByProviderReference(notice.attemptReference()).orElse(null);
        if (found == null) return recordOrphan(notice);

        OrderRow order = ledger.findOrder(found.orderId()).orElseThrow(ContractException::notFound);
        BookingService.Locked locked = order.principal() ? bookings.lock(order.bookingId(), List.of()) : null;
        order = ledger.lockOrder(order.orderId()).orElseThrow(ContractException::notFound);
        var attempt = ledger.lockAttempt(found.attemptId()).orElseThrow(ContractException::notFound);

        if (notice.outcome() != Outcome.SUCCEEDED) {
            if (!"pending".equals(attempt.status())) return NoticeResult.DUPLICATE;
            ledger.resolveAttempt(attempt.attemptId(), "failed");
            if (!ledger.hasPendingAttempt(order.orderId())) vouchers.releaseHeld(order.orderId());
            return NoticeResult.FAILED_RECORDED;
        }

        String external = notice.externalTransactionReference();
        if (external != null && ledger.externalReferenceRecorded(notice.providerScope(), external)) {
            return NoticeResult.DUPLICATE;
        }
        var existing = ledger.receiptOfAttempt(attempt.attemptId()).orElse(null);
        boolean openHold = openZaloPayHold(existing);
        if ("succeeded".equals(attempt.status()) || (existing != null && !openHold)) {
            return NoticeResult.DUPLICATE;
        }

        boolean amountMatches = notice.observedAmount() != null
                && notice.observedAmount().compareTo(attempt.requestedAmount()) == 0
                && notice.observedAmount().compareTo(order.amountDue()) == 0
                && order.currency().equals(notice.currency());
        boolean payable = "pending".equals(attempt.status()) && order.awaitingCollection()
                && ledger.collectionOf(order.orderId()).isEmpty();
        boolean holdValid = locked == null
                || ledger.holdState(order.bookingId(), locked.decision().nowUtc()).onlineHoldValid();

        if (amountMatches && payable && holdValid) {
            Long receiptId = storeReceipt(openHold, existing, notice, attempt.attemptId(), order.orderId(), external,
                    "verified", "not_required", notice.currency());
            if (receiptId == null) return NoticeResult.DUPLICATE;
            ledger.resolveAttempt(attempt.attemptId(), "succeeded");
            credit(order, receiptId, null, "Thanh toán online (" + notice.providerScope() + ")", locked);
            return NoticeResult.APPLIED;
        }
        String currency = notice.currency() == null ? order.currency() : notice.currency();
        if (storeReceipt(openHold, existing, notice, attempt.attemptId(), order.orderId(), external,
                "verified", "pending", currency) == null) {
            return NoticeResult.DUPLICATE;
        }
        ledger.markAttemptReconciliation(attempt.attemptId());
        LOG.warn("Payment {} for order {} moved to reconciliation (amountMatches={}, payable={}, holdValid={})",
                notice.attemptReference(), order.orderId(), amountMatches, payable, holdValid);
        return NoticeResult.RECONCILIATION_REQUIRED;
    }

    /**
     * Credits a verified receipt equal to amount_due: order_collection, Order collected, Booking confirmed with
     * courts allocated and coach confirmed when it was held, and the held voucher settled. Same transaction.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void credit(OrderRow order, long receiptId, Long actorAccountId, String reason, BookingService.Locked locked) {
        ledger.insertCollection(order.orderId(), receiptId);
        if (order.principal()) {
            if (locked == null) throw new IllegalStateException("Principal Order credited without the Booking lock");
            var booking = locked.booking();
            var now = locked.decision().nowUtc();
            bookingOrders.markCollected(order.bookingId());
            if (booking.isHeld()) {
                var before = booking.getStatus();
                booking.confirm(now);
                coaches.transition(booking.getId(), "held", "confirmed");
                ledger.allocateHeldCourts(booking.getId());
                histories.save(new BookingHistory(booking.getId(), actorAccountId, BookingEvents.CONFIRMED, now,
                        before, booking.getStatus(), reason));
            } else {
                histories.save(new BookingHistory(booking.getId(), actorAccountId, BookingEvents.COLLECTED, now,
                        booking.getStatus(), booking.getStatus(), reason));
            }
        } else {
            orderPayments.markOrderCollected(order.orderId());
        }
        vouchers.settleOnCollection(order.orderId(), order.amountDue());
    }

    /**
     * Records the provider's answer for a receipt waiting in reconciliation. The receipt is marked reconciled
     * (verified or rejected) but never credited afterwards: late money does not revive a Booking (BR-045).
     */
    @Transactional
    public ReconciliationView reconcile(long transactionId, VerifiedPaymentNotice lookup) {
        TransactionRow receipt = ledger.findTransaction(transactionId).orElseThrow(ContractException::notFound);
        if (receipt.refund()) throw ContractException.stateConflict("Vui lòng xử lý tại trang Quản lý hoàn tiền.");
        Long orderId = orderOf(receipt);
        if (orderId != null) ledger.lockOrder(orderId);
        receipt = ledger.lockTransaction(transactionId).orElseThrow(ContractException::notFound);
        if ("pending".equals(receipt.reconciliationStatus()) && lookup != null) {
            switch (lookup.outcome()) {
                case SUCCEEDED -> {
                    boolean same = receipt.amountObserved() != null && lookup.observedAmount() != null
                            && receipt.amountObserved().compareTo(lookup.observedAmount()) == 0;
                    ledger.markReconciliation(transactionId, same ? "verified" : "rejected", "reconciled");
                }
                case FAILED, NOT_FOUND -> ledger.markReconciliation(transactionId, "rejected", "reconciled");
                case UNKNOWN -> { }
            }
        }
        return view(ledger.findTransaction(transactionId).orElseThrow(ContractException::notFound));
    }

    public ReconciliationView view(TransactionRow transaction) {
        var attempt = transaction.attemptId() == null ? null : ledger.findAttemptById(transaction.attemptId()).orElse(null);
        Long orderId = transaction.contextOrderId();
        if (orderId == null && attempt != null) orderId = attempt.orderId();
        if (orderId == null) orderId = ledger.orderOfCollection(transaction.transactionId()).orElse(null);
        boolean onlineGateway = "vnpay".equals(transaction.providerScope())
                || ZaloPayGateway.SCOPE.equals(transaction.providerScope());
        String channel = attempt != null ? attempt.channel() : onlineGateway ? "online" : null;
        return new ReconciliationView(Long.toString(transaction.transactionId()),
                orderId == null ? null : orderId.toString(),
                transaction.amountObserved() == null ? null : transaction.amountObserved().toPlainString(),
                transaction.currency(), transaction.reconciliationStatus(), channel,
                onlineGateway && attempt != null && "online".equals(channel) && attempt.providerReference() != null,
                transaction.recordedAt(), transaction.verificationStatus());
    }

    private Long orderOf(TransactionRow transaction) {
        if (transaction.contextOrderId() != null) return transaction.contextOrderId();
        if (transaction.attemptId() != null) {
            var attempt = ledger.findAttemptById(transaction.attemptId());
            if (attempt.isPresent()) return attempt.get().orderId();
        }
        return ledger.orderOfCollection(transaction.transactionId()).orElse(null);
    }

    /** A verified payment that matches no stored attempt is kept as evidence for reconciliation. */
    private NoticeResult recordOrphan(VerifiedPaymentNotice notice) {
        String external = notice.externalTransactionReference();
        if (notice.outcome() != Outcome.SUCCEEDED || external == null) return NoticeResult.IGNORED;
        if (ledger.externalReferenceRecorded(notice.providerScope(), external)) return NoticeResult.DUPLICATE;
        ledger.insertReceipt(null, null, notice.providerScope(), external, notice.observedAmount(),
                notice.currency() == null ? "VND" : notice.currency(), "verified", "pending", notice.evidenceRef(),
                notice.occurredAt());
        LOG.warn("Payment {} matches no attempt; kept for reconciliation", notice.attemptReference());
        return NoticeResult.RECONCILIATION_REQUIRED;
    }

    /** Receipt written before order_url, still waiting for ZaloPay to confirm the money. */
    private static boolean openZaloPayHold(TransactionRow receipt) {
        return receipt != null && ZaloPayGateway.SCOPE.equals(receipt.providerScope())
                && receipt.externalReference() == null && "unverified".equals(receipt.verificationStatus())
                && "not_required".equals(receipt.reconciliationStatus());
    }

    /** Returns null when a concurrent callback already closed the open hold. */
    private Long storeReceipt(boolean openHold, TransactionRow existing, VerifiedPaymentNotice notice,
                              long attemptId, long orderId, String external, String verification,
                              String reconciliation, String currency) {
        if (openHold) {
            boolean updated = ledger.finalizeOpenZaloPayReceipt(existing.transactionId(), external,
                    notice.observedAmount(), currency, verification, reconciliation, notice.evidenceRef(),
                    notice.occurredAt());
            return updated ? existing.transactionId() : null;
        }
        return ledger.insertReceipt(attemptId, orderId, notice.providerScope(), external, notice.observedAmount(),
                currency, verification, reconciliation, notice.evidenceRef(), notice.occurredAt());
    }
}
