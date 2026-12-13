package vn.edu.hsf302.pickleball.service.payment;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.service.booking.port.CollectionLedgerPort;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;

/**
 * Ledger rows for BookingService.collect (cash at the desk) and the simulated online payment. The receipt has no
 * provider scope, so a later refund is settled with Admin evidence and never sent to a gateway.
 */
@Service
public class CollectionLedgerAdapter implements CollectionLedgerPort {
    /** Request references with this prefix are generated here only; callers cannot submit them. */
    static final String RESERVED_PREFIX = "booking:";

    private final PaymentLedgerStore ledger;
    private final VoucherApplicationService vouchers;

    public CollectionLedgerAdapter(PaymentLedgerStore ledger, VoucherApplicationService vouchers) {
        this.ledger = ledger;
        this.vouchers = vouchers;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void recordCollection(long bookingId, String channel, String evidence) {
        long orderId = ledger.principalOrderOfBooking(bookingId).orElseThrow(ContractException::notFound);
        var order = ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        if (ledger.collectionOf(orderId).isPresent()) {
            throw ContractException.stateConflict("Order đã có khoản thu hợp lệ.");
        }
        if (order.amountDue().signum() <= 0) return;
        String reference = RESERVED_PREFIX + channel + ":" + orderId;
        if (ledger.findAttempt(orderId, reference).isPresent()) throw ContractException.idempotencyConflict();
        long attemptId = ledger.insertAttempt(orderId, channel, order.amountDue(), reference, "succeeded");
        long receiptId = ledger.insertReceipt(attemptId, orderId, null, null, order.amountDue(), order.currency(),
                "verified", "not_required", evidence, null);
        ledger.insertCollection(orderId, receiptId);
        vouchers.settleOnCollection(orderId, order.amountDue());
    }
}
