package vn.edu.hsf302.pickleball.service.loyalty.port;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.Voucher;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;
import vn.edu.hsf302.pickleball.entity.payment.FinancialTransaction;
import vn.edu.hsf302.pickleball.entity.payment.FlowKind;
import vn.edu.hsf302.pickleball.entity.payment.OrderCollection;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherUsageRepository;
import vn.edu.hsf302.pickleball.repository.payment.FinancialTransactionRepository;
import vn.edu.hsf302.pickleball.repository.payment.OrderCollectionRepository;

class JpaVoucherPaymentPortTest {
    private static final Instant NOW = Instant.parse("2026-12-10T05:00:00.000Z");

    private final VoucherUsageRepository usages = mock(VoucherUsageRepository.class);
    private final VoucherRepository vouchers = mock(VoucherRepository.class);
    private final FinancialTransactionRepository transactions = mock(FinancialTransactionRepository.class);
    private final OrderCollectionRepository collections = mock(OrderCollectionRepository.class);
    private final LoyaltyStore store = mock(LoyaltyStore.class);
    private final VoucherPaymentPort port =
            new JpaVoucherPaymentPort(usages, vouchers, transactions, collections, store);

    @Test
    void heldVoucherIsConsumedOrReleasedAndMissingUsageIsANoOp() {
        when(store.nowUtc()).thenReturn(NOW);
        var consumed = new VoucherUsage(1L, 90L, NOW);
        var released = new VoucherUsage(2L, 91L, NOW);
        when(usages.lockByOrder(90L, "held")).thenReturn(Optional.of(consumed));
        when(usages.lockByOrder(91L, "held")).thenReturn(Optional.of(released));
        when(usages.lockByOrder(92L, "held")).thenReturn(Optional.empty());

        assertThat(port.consumeHeld(90L)).isTrue();
        assertThat(port.releaseHeld(91L)).isTrue();
        assertThat(port.consumeHeld(92L)).isFalse();
        assertThat(consumed.getStatus()).isEqualTo(UsageStatus.USED);
        assertThat(consumed.getUsedAt()).isEqualTo(NOW);
        assertThat(released.getStatus()).isEqualTo(UsageStatus.RELEASED);
        assertThat(released.getReleasedAt()).isEqualTo(NOW);
    }

    @Test
    void completedRefundRestoresUsedVoucherOnlyWhileStillValidAndOnlyOnce() {
        when(store.nowUtc()).thenReturn(NOW);
        when(transactions.findById(50L)).thenReturn(Optional.of(refund(50L, 40L, NOW)));
        when(collections.findById(90L)).thenReturn(Optional.of(collection(90L, 40L)));
        var used = new VoucherUsage(1L, 90L, NOW.minus(Duration.ofDays(2)));
        used.consume(NOW.minus(Duration.ofDays(2)));
        when(usages.lockByOrder(90L, "used")).thenReturn(Optional.of(used));
        when(vouchers.lockById(1L)).thenReturn(Optional.of(voucher(NOW.plus(Duration.ofDays(3)))));

        assertThat(port.restoreEligible(90L, 50L)).isTrue();
        assertThat(used.getStatus()).isEqualTo(UsageStatus.RESTORED);
        assertThat(used.getRestoredFromRefundId()).isEqualTo(50L);

        when(usages.existsByRestoredFromRefundId(50L)).thenReturn(true);
        var another = new VoucherUsage(1L, 90L, NOW);
        another.consume(NOW);
        when(usages.lockByOrder(90L, "used")).thenReturn(Optional.of(another));
        assertThat(port.restoreEligible(90L, 50L)).isFalse();
        assertThat(another.getStatus()).isEqualTo(UsageStatus.USED);
    }

    @Test
    void expiredVoucherIsNotRestored() {
        when(store.nowUtc()).thenReturn(NOW);
        when(transactions.findById(50L)).thenReturn(Optional.of(refund(50L, 40L, NOW)));
        when(collections.findById(90L)).thenReturn(Optional.of(collection(90L, 40L)));
        var used = new VoucherUsage(1L, 90L, NOW);
        used.consume(NOW);
        when(usages.lockByOrder(90L, "used")).thenReturn(Optional.of(used));
        when(vouchers.lockById(1L)).thenReturn(Optional.of(voucher(NOW)));

        assertThat(port.restoreEligible(90L, 50L)).isFalse();
        assertThat(used.getStatus()).isEqualTo(UsageStatus.USED);
    }

    @Test
    void incompleteRefundOrRefundOfAnotherOrderIsRejected() {
        when(collections.findById(90L)).thenReturn(Optional.of(collection(90L, 40L)));
        when(transactions.findById(50L)).thenReturn(Optional.of(refund(50L, 40L, null)));
        when(transactions.findById(51L)).thenReturn(Optional.of(refund(51L, 41L, NOW)));

        for (long refundId : new long[] {50L, 51L}) {
            assertThatThrownBy(() -> port.restoreEligible(90L, refundId))
                    .isInstanceOf(ContractException.class)
                    .extracting(error -> ((ContractException) error).code()).isEqualTo("STATE_CONFLICT");
        }
    }

    private static FinancialTransaction refund(long id, long originalCollectionId, Instant completedAt) {
        var refund = instantiate(FinancialTransaction.class);
        ReflectionTestUtils.setField(refund, "id", id);
        ReflectionTestUtils.setField(refund, "flowKind", FlowKind.REFUND);
        ReflectionTestUtils.setField(refund, "originalCollectionId", originalCollectionId);
        ReflectionTestUtils.setField(refund, "completedAt", completedAt);
        return refund;
    }

    private static OrderCollection collection(long orderId, long receiptId) {
        var collection = instantiate(OrderCollection.class);
        ReflectionTestUtils.setField(collection, "orderId", orderId);
        ReflectionTestUtils.setField(collection, "financialTransactionId", receiptId);
        return collection;
    }

    private static Voucher voucher(Instant expiresAt) {
        return new Voucher(7L, 3L, 11L, UUID.randomUUID(), expiresAt.minus(Duration.ofDays(30)), expiresAt,
                BigDecimal.TEN);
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
