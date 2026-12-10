package vn.edu.hsf302.pickleball.service.payment.impl;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;
import vn.edu.hsf302.pickleball.entity.payment.FinancialTransaction;
import vn.edu.hsf302.pickleball.entity.payment.FlowKind;
import vn.edu.hsf302.pickleball.entity.payment.OrderCollection;
import vn.edu.hsf302.pickleball.entity.payment.PaymentAttempt;
import vn.edu.hsf302.pickleball.entity.payment.ReconciliationStatus;
import vn.edu.hsf302.pickleball.repository.payment.FinancialTransactionRepository;
import vn.edu.hsf302.pickleball.repository.payment.OrderCollectionRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentAttemptRepository;
import vn.edu.hsf302.pickleball.service.payment.PaymentService;

@Service
@Transactional(readOnly = true)
public class PaymentServiceImpl implements PaymentService {
    private final FinancialTransactionRepository transactions;
    private final PaymentAttemptRepository attempts;
    private final OrderCollectionRepository collections;

    public PaymentServiceImpl(FinancialTransactionRepository transactions, PaymentAttemptRepository attempts,
                              OrderCollectionRepository collections) {
        this.transactions = transactions;
        this.attempts = attempts;
        this.collections = collections;
    }

    /** Pending transactions in a stable order: recorded_at, then financial_transaction_id. */
    @Override
    public PageView<ReconciliationView> listReconciliation(Actor actor, PageQuery page) {
        if (actor == null || !"admin".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Admin được xem đối soát.");
        }
        var pending = transactions.findByReconciliationStatus(ReconciliationStatus.PENDING,
                PageRequest.of(page.page(), page.size(), Sort.by("recordedAt", "id")));
        return new PageView<>(pending.map(this::view).getContent(), pending.getNumber(), pending.getSize(),
                pending.getTotalElements());
    }

    private ReconciliationView view(FinancialTransaction transaction) {
        Long orderId = orderOf(transaction);
        return new ReconciliationView(transaction.getId().toString(), orderId == null ? null : orderId.toString(),
                transaction.getAmountObserved() == null ? null : transaction.getAmountObserved().toPlainString(),
                transaction.getCurrency(), transaction.getReconciliationStatus().code());
    }

    /** context_order_id first, then the attempt's Order, then the Order credited by the (original) receipt. */
    private Long orderOf(FinancialTransaction transaction) {
        if (transaction.getContextOrderId() != null) return transaction.getContextOrderId();
        if (transaction.getPaymentAttemptId() != null) {
            var attempt = attempts.findById(transaction.getPaymentAttemptId()).map(PaymentAttempt::getOrderId);
            if (attempt.isPresent()) return attempt.get();
        }
        long receiptId = transaction.getFlowKind() == FlowKind.REFUND
                ? transaction.getOriginalCollectionId() : transaction.getId();
        return collections.findByFinancialTransactionId(receiptId).map(OrderCollection::getOrderId).orElse(null);
    }
}
