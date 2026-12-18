package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.TransactionRow;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyEffects;
import vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort;

class RefundLedgerTest {
    private static final Instant T = Instant.parse("2026-12-13T03:00:00Z");

    private final PaymentLedgerStore store = mock(PaymentLedgerStore.class);
    private final VoucherPaymentPort vouchers = mock(VoucherPaymentPort.class);
    private final LoyaltyEffects loyalty = mock(LoyaltyEffects.class);
    private final RefundLedger ledger = new RefundLedger(store, vouchers, loyalty, new PayoutCipher(""));

    @Test
    void encryptedRecipientIsBoundToItsRefund() {
        var cipher = new PayoutCipher(java.util.Base64.getEncoder().encodeToString(new byte[32]));
        var data = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout(
                "transfer", "Test Bank", "001234567", "Nguyễn Văn A");
        var bytes = cipher.encrypt(7, data);
        assertThat(cipher.decrypt(7, bytes)).isEqualTo(data);
        assertThatThrownBy(() -> cipher.decrypt(8, bytes)).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> new PayoutCipher("").encrypt(7, data)).isInstanceOf(ContractException.class);
    }

    @Test
    void customerHistoryHidesInternalNotesAndIncludesOwnReason() {
        when(store.findOrder(10)).thenReturn(Optional.of(order()));
        var internal = mock(TransactionRow.class);
        when(internal.refundSource()).thenReturn("admin");
        when(internal.refundReason()).thenReturn("Internal");
        var own = mock(TransactionRow.class);
        when(own.refundSource()).thenReturn("customer");
        when(own.refundReason()).thenReturn("Thu sai");
        when(store.refundsForOrder(10)).thenReturn(java.util.List.of(internal, own));
        var rows = ledger.mine(10, 9);
        assertThat(rows.get(0).reason()).isNull();
        assertThat(rows.get(1).reason()).isEqualTo("Thu sai");
        assertThat(RefundLedger.view(internal).reason()).isEqualTo("Internal");
    }

    @Test
    void anotherCustomerCannotReadOrRequest() {
        when(store.findOrder(10)).thenReturn(Optional.of(order()));
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        assertThatThrownBy(() -> ledger.mine(10, 8)).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> ledger.request(10, null, "Thu sai", 8L, null)).isInstanceOf(ContractException.class);
        verify(store, never()).refundsForOrder(10);
        verify(store, never()).collectionOf(10);
    }

    @Test
    void customerRequestsOnlyRemainingBalanceOnce() {
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.collectionOf(10)).thenReturn(Optional.of(100L));
        when(store.lockTransaction(100)).thenReturn(Optional.of(receipt()));
        when(store.committedRefunds(100)).thenReturn(new BigDecimal("150000"));
        when(store.openRefunds(100)).thenReturn(0, 1);
        when(store.insertRefund(100, 10, new BigDecimal("150000"), "VND", "customer", "Thu sai")).thenReturn(200L);
        when(store.findTransaction(200)).thenReturn(Optional.of(refund(null, null, "unverified", "not_required")));
        assertThat(ledger.request(10, null, "Thu sai", 9L, null).outcome()).isEqualTo("requested");
        assertThatThrownBy(() -> ledger.request(10, null, "Thu sai", 9L, null)).isInstanceOf(ContractException.class);
        verify(store).insertRefund(100, 10, new BigDecimal("150000"), "VND", "customer", "Thu sai");
    }

    @Test
    void cancellationRequiresReceiptAndPreservesReason() {
        when(store.principalOrderOfBooking(3)).thenReturn(Optional.of(10L));
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        assertThatThrownBy(() -> ledger.requestForBooking(3, null, "Bận")).isInstanceOf(ContractException.class);
        when(store.collectionOf(10)).thenReturn(Optional.of(100L));
        when(store.lockTransaction(100)).thenReturn(Optional.of(gatewayReceipt()));
        when(store.committedRefunds(100)).thenReturn(BigDecimal.ZERO);
        ledger.requestForBooking(3, null, "Bận");
        verify(store).insertRefund(100, 10, new BigDecimal("300000"), "VND", "booking", "Bận");
    }

    @Test
    void outcomeFollowsApprovalCompletionAndReconciliation() {
        assertThat(RefundLedger.outcome(refund(null, null, "unverified", "not_required"))).isEqualTo("requested");
        assertThat(RefundLedger.outcome(refund(T, null, "unverified", "not_required"))).isEqualTo("approved");
        assertThat(RefundLedger.outcome(refund(T, null, "unverified", "pending"))).isEqualTo("reconciliation");
        assertThat(RefundLedger.outcome(refund(T, null, "rejected", "reconciled"))).isEqualTo("rejected");
        assertThat(RefundLedger.outcome(refund(T, T, "verified", "not_required"))).isEqualTo("completed");
    }

    @Test
    void bankAccountIsStoredAndTheGatewayRefundIsNotOpened() {
        var cipher = new PayoutCipher(java.util.Base64.getEncoder().encodeToString(new byte[32]));
        var paying = new RefundLedger(store, vouchers, loyalty, cipher);
        TransactionRow zalo = new TransactionRow(100, 50L, 10L, null, null, "zalopay", "zp1", "receipt", null,
                new BigDecimal("300000"), "VND", "verified", "not_required", null, T, null, null, null, null, null);
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.collectionOf(10)).thenReturn(Optional.of(100L));
        when(store.lockTransaction(100)).thenReturn(Optional.of(zalo));
        when(store.committedRefunds(100)).thenReturn(BigDecimal.ZERO);
        when(store.openRefunds(100)).thenReturn(0);
        when(store.insertRefund(100, 10, new BigDecimal("300000"), "VND", "admin", "Thu sai")).thenReturn(200L);
        when(store.setPayout(eq(200L), eq("transfer"), any(), eq("4567"))).thenReturn(true);
        when(store.setPayout(eq(200L), eq("cash"), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull()))
                .thenReturn(true);
        when(store.findTransaction(200)).thenReturn(Optional.of(refund(null, null, "unverified", "not_required")));
        var payout = new Payout("transfer", "Vietcombank", "001234567", "NGUYEN VAN A");

        assertThat(paying.request(10, null, "Thu sai", null, new Payout("cash", null, null, null)).outcome())
                .isEqualTo("requested");
        assertThat(paying.request(10, null, "Thu sai", null, payout).outcome()).isEqualTo("requested");

        verify(store, never()).assignZaloPayRefund(anyLong());
        verify(store).setPayout(eq(200L), eq("cash"), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull());
        verify(store).setPayout(eq(200L), eq("transfer"), any(), eq("4567"));
    }

    @Test
    void requestIsCappedByTheReceiptMinusRefundsInProgress() {
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.collectionOf(10)).thenReturn(Optional.of(100L));
        when(store.lockTransaction(100)).thenReturn(Optional.of(receipt()));
        when(store.committedRefunds(100)).thenReturn(new BigDecimal("150000"));

        assertThatThrownBy(() -> ledger.request(10, new BigDecimal("150001"), "Thu sai", null, null))
                .isInstanceOf(ContractException.class).hasMessageContaining("150000");
        verify(store, never()).insertRefund(anyLong(), anyLong(), any(), any(), any(), any());

        when(store.insertRefund(100, 10, new BigDecimal("150000"), "VND", "admin", "Thu sai")).thenReturn(200L);
        when(store.findTransaction(200)).thenReturn(Optional.of(refund(null, null, "unverified", "not_required")));
        assertThat(ledger.request(10, null, "Thu sai", null, null).outcome()).isEqualTo("requested");
        verify(store).insertRefund(100, 10, new BigDecimal("150000"), "VND", "admin", "Thu sai");
    }

    @Test
    void requestWithoutReceiptIsAStateConflict() {
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.collectionOf(10)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> ledger.request(10, null, "Thu sai", null, null))
                .isInstanceOfSatisfying(ContractException.class, error -> assertThat(error.code()).isEqualTo("STATE_CONFLICT"));
    }

    @Test
    void completingAFullRefundRestoresTheVoucherAndAdjustsPoints() {
        stubCompletion(new BigDecimal("300000"));
        ledger.complete(200, null, "cash-slip-1", null, null);
        verify(store).completeRefund(200, new BigDecimal("300000"), "cash-slip-1", null, null);
        var order = org.mockito.Mockito.inOrder(loyalty, vouchers);
        order.verify(loyalty).adjustForRefund(10, 200);
        order.verify(vouchers).restoreEligible(10, 200);
    }

    @Test
    void completingAPartialRefundNeverRestoresTheVoucher() {
        stubCompletion(new BigDecimal("100000"));
        ledger.complete(200, null, "cash-slip-1", null, null);
        verify(vouchers, never()).restoreEligible(anyLong(), anyLong());
        verify(loyalty).adjustForRefund(10, 200);
    }

    @Test
    void aDifferentProviderAmountGoesToReconciliationInsteadOfCompleting() {
        stubCompletion(new BigDecimal("300000"));
        ledger.complete(200, new BigDecimal("1"), "vnpay:refund:x", "vnpay", "99");
        verify(store).markRefundPendingReconciliation(200, "vnpay:refund:x");
        verify(store, never()).completeRefund(anyLong(), any(), any(), any(), any());
    }

    @Test
    void legacyGatewayRefundCannotBeManuallyPaidOrRejected() {
        var row = mock(TransactionRow.class);
        when(row.refund()).thenReturn(true);
        when(row.contextOrderId()).thenReturn(10L);
        when(row.payout()).thenReturn(new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PayoutSummary(
                "legacy_gateway", null, null, null, null, null, T, 1L, null, null, null));
        when(store.findTransaction(200)).thenReturn(Optional.of(row));
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.lockTransaction(200)).thenReturn(Optional.of(row));
        assertThatThrownBy(() -> ledger.reject(200, "ticket-1", 1)).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> ledger.paid(200, 1, "slip-1", false)).isInstanceOf(ContractException.class);
        verify(store, never()).recordOperator(anyLong(), anyLong(), any(), any());
    }

    @Test
    void providerSuccessForARejectedRefundGoesToReconciliation() {
        var rejected = new TransactionRow(200, null, 10L, 100L, 1L, null, null, "refund", new BigDecimal("150000"),
                null, "VND", "rejected", "reconciled", null, T, T, null, null, null, null);
        when(store.findTransaction(200)).thenReturn(Optional.of(rejected));
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.lockTransaction(200)).thenReturn(Optional.of(rejected));

        ledger.complete(200, new BigDecimal("150000"), "vnpay:refund:q", "vnpay", "R1");

        verify(store).markRefundPendingReconciliation(200, "vnpay:refund:q");
        verify(store, never()).completeRefund(anyLong(), any(), any(), any(), any());
    }

    private static TransactionRow gatewayReceipt() {
        return new TransactionRow(100, 50L, 10L, null, null, "vnpay", "TX1", "receipt", null, new BigDecimal("300000"),
                "VND", "verified", "not_required", null, T, null, null, null, null, null);
    }

    private void stubCompletion(BigDecimal completedTotal) {
        var approved = new TransactionRow(200, null, 10L, 100L, 1L, null, null, "refund", completedTotal, null,
                "VND", "unverified", "not_required", null, T, T, null, null, null, null);
        when(store.findTransaction(200)).thenReturn(Optional.of(approved));
        when(store.lockOrder(10)).thenReturn(Optional.of(order()));
        when(store.lockTransaction(200)).thenReturn(Optional.of(approved));
        when(store.findTransaction(100)).thenReturn(Optional.of(receipt()));
        when(store.completedRefunds(100)).thenReturn(completedTotal);
        when(store.completeRefund(anyLong(), any(), any(), any(), any())).thenReturn(true);
    }

    private static OrderRow order() {
        return new OrderRow(10, 1, 3L, 9L, "principal", "collected", new BigDecimal("300000"), "VND");
    }

    private static TransactionRow receipt() {
        return new TransactionRow(100, 50L, 10L, null, null, null, null, "receipt", null, new BigDecimal("300000"),
                "VND", "verified", "not_required", null, T, null, null, null, null, null);
    }

    private static TransactionRow refund(Instant approvedAt, Instant completedAt, String verification,
                                         String reconciliation) {
        return new TransactionRow(200, null, 10L, 100L, approvedAt == null ? null : 1L, null, null, "refund",
                new BigDecimal("150000"), completedAt == null ? null : new BigDecimal("150000"), "VND", verification,
                reconciliation, null, T, approvedAt, completedAt, null, null, null);
    }
}
