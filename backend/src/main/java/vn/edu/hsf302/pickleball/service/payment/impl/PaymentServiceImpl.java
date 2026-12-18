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
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;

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
        var pending = transactions.findByFlowKindAndReconciliationStatus(FlowKind.RECEIPT, ReconciliationStatus.PENDING,
                PageRequest.of(page.page(), page.size(), Sort.by("recordedAt", "id")));
        return new PageView<>(pending.map(this::view).getContent(), pending.getNumber(), pending.getSize(),
                pending.getTotalElements());
    }

    private ReconciliationView view(FinancialTransaction transaction) {
        PaymentAttempt attempt = transaction.getPaymentAttemptId() == null ? null
                : attempts.findById(transaction.getPaymentAttemptId()).orElse(null);
        Long orderId = transaction.getContextOrderId();
        if (orderId == null && attempt != null) orderId = attempt.getOrderId();
        if (orderId == null) orderId = collections.findByFinancialTransactionId(transaction.getId())
                .map(OrderCollection::getOrderId).orElse(null);
        boolean onlineGateway = "vnpay".equals(transaction.getProviderScope())
                || ZaloPayGateway.SCOPE.equals(transaction.getProviderScope());
        String channel = attempt != null ? attempt.getChannel().code() : onlineGateway ? "online" : null;
        return new ReconciliationView(transaction.getId().toString(), orderId == null ? null : orderId.toString(),
                transaction.getAmountObserved() == null ? null : transaction.getAmountObserved().toPlainString(),
                transaction.getCurrency(), transaction.getReconciliationStatus().code(), channel,
                onlineGateway && attempt != null && "online".equals(channel) && attempt.getProviderAttemptReference() != null,
                transaction.getRecordedAt(), transaction.getVerificationStatus() == null ? null : transaction.getVerificationStatus().code());
    }
}
