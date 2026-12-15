package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.entity.payment.FinancialTransaction;
import vn.edu.hsf302.pickleball.entity.payment.FlowKind;
import vn.edu.hsf302.pickleball.entity.payment.OrderCollection;
import vn.edu.hsf302.pickleball.entity.payment.ReconciliationStatus;
import vn.edu.hsf302.pickleball.repository.payment.FinancialTransactionRepository;
import vn.edu.hsf302.pickleball.repository.payment.OrderCollectionRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentAttemptRepository;
import vn.edu.hsf302.pickleball.service.payment.impl.PaymentServiceImpl;

class PaymentServiceTest {
    private final FinancialTransactionRepository transactions = mock(FinancialTransactionRepository.class);
    private final PaymentAttemptRepository attempts = mock(PaymentAttemptRepository.class);
    private final OrderCollectionRepository collections = mock(OrderCollectionRepository.class);
    private final PaymentService service = new PaymentServiceImpl(transactions, attempts, collections);

    @Test
    void reconciliationListsPendingTransactionsInStableOrderWithTheirOrder() {
        var late = transaction(5L, FlowKind.RECEIPT, 30L, null, new BigDecimal("300000.0000"));
        var unmatched = transaction(6L, FlowKind.RECEIPT, null, null, null);
        Pageable expected = PageRequest.of(0, 20, Sort.by("recordedAt", "id"));
        when(transactions.findByFlowKindAndReconciliationStatus(eq(FlowKind.RECEIPT), eq(ReconciliationStatus.PENDING), eq(expected)))
                .thenReturn(new PageImpl<>(List.of(late, unmatched), expected, 2));
        var collection = instantiate(OrderCollection.class);
        ReflectionTestUtils.setField(collection, "orderId", 31L);
        when(collections.findByFinancialTransactionId(6L)).thenReturn(Optional.of(collection));

        var page = service.listReconciliation(new Actor(1L, "admin", null), new PageQuery(0, 20));

        assertThat(page.totalItems()).isEqualTo(2);
        assertThat(page.items()).extracting("transactionId", "orderId", "observedAmount", "currency", "reconciliationStatus")
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("5", "30", "300000.0000", "VND", "pending"),
                        org.assertj.core.groups.Tuple.tuple("6", "31", null, "VND", "pending"));
    }

    @Test
    void onlyAdminReadsReconciliation() {
        for (var actor : List.of(new Actor(2L, "staff", 5L), new Actor(3L, "customer", null))) {
            assertThatThrownBy(() -> service.listReconciliation(actor, new PageQuery(0, 20)))
                    .isInstanceOf(AccessDeniedException.class);
        }
        verifyNoInteractions(transactions, attempts, collections);
    }

    private static FinancialTransaction transaction(long id, FlowKind kind, Long contextOrderId,
                                                    Long originalCollectionId, BigDecimal observed) {
        var transaction = instantiate(FinancialTransaction.class);
        ReflectionTestUtils.setField(transaction, "id", id);
        ReflectionTestUtils.setField(transaction, "flowKind", kind);
        ReflectionTestUtils.setField(transaction, "contextOrderId", contextOrderId);
        ReflectionTestUtils.setField(transaction, "originalCollectionId", originalCollectionId);
        ReflectionTestUtils.setField(transaction, "amountObserved", observed);
        ReflectionTestUtils.setField(transaction, "currency", "VND");
        ReflectionTestUtils.setField(transaction, "reconciliationStatus", ReconciliationStatus.PENDING);
        return transaction;
    }

    private static <T> T instantiate(Class<T> type) {
        try {
            var constructor = type.getDeclaredConstructor();
            constructor.setAccessible(true);
            return constructor.newInstance();
        } catch (ReflectiveOperationException error) {
            throw new IllegalStateException(error);
        }
    }
}
