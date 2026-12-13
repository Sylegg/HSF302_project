package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;

class CollectionLedgerAdapterTest {
    private final PaymentLedgerStore ledger = mock(PaymentLedgerStore.class);
    private final VoucherApplicationService vouchers = mock(VoucherApplicationService.class);
    private final CollectionLedgerAdapter adapter = new CollectionLedgerAdapter(ledger, vouchers);

    @Test
    void deskCollectionWritesAttemptReceiptAndCollection() {
        stubOrder("300000");
        when(ledger.insertAttempt(10, "cash", new BigDecimal("300000"), "booking:cash:10", "succeeded")).thenReturn(30L);
        when(ledger.insertReceipt(30L, 10L, null, null, new BigDecimal("300000"), "VND", "verified", "not_required",
                null, null)).thenReturn(100L);

        adapter.recordCollection(3, "cash", null);

        verify(ledger).insertCollection(10, 100);
        verify(vouchers).settleOnCollection(10, new BigDecimal("300000"));
    }

    @Test
    void anOrderThatAlreadyHasAReceiptIsNotCollectedTwice() {
        stubOrder("300000");
        when(ledger.collectionOf(10)).thenReturn(Optional.of(100L));

        assertThatThrownBy(() -> adapter.recordCollection(3, "cash", null)).isInstanceOf(ContractException.class);
        verify(ledger, never()).insertAttempt(anyLong(), any(), any(), any(), any());
    }

    @Test
    void zeroAmountOrdersNeedNoLedgerRows() {
        stubOrder("0");
        adapter.recordCollection(3, "cash", null);
        verify(ledger, never()).insertAttempt(anyLong(), any(), any(), any(), any());
    }

    private void stubOrder(String amountDue) {
        var order = new OrderRow(10, 1, 3L, 9L, "principal", "awaiting_collection", new BigDecimal(amountDue), "VND");
        when(ledger.principalOrderOfBooking(3)).thenReturn(Optional.of(10L));
        when(ledger.lockOrder(10)).thenReturn(Optional.of(order));
        when(ledger.collectionOf(10)).thenReturn(Optional.empty());
        when(ledger.findAttempt(10, "booking:cash:10")).thenReturn(Optional.empty());
    }
}
