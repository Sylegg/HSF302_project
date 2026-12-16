package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.TransactionRow;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.PaymentSettlement.NoticeResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

/** Standalone (non-Booking) Orders, so the Booking lock path is not involved. */
class PaymentSettlementTest {
    private static final Instant T = Instant.parse("2026-12-13T03:00:00Z");

    private final PaymentLedgerStore ledger = mock(PaymentLedgerStore.class);
    private final BookingService bookings = mock(BookingService.class);
    private final OrderPaymentPort orderPayments = mock(OrderPaymentPort.class);
    private final VoucherApplicationService vouchers = mock(VoucherApplicationService.class);
    private final PaymentSettlement settlement = new PaymentSettlement(ledger, bookings, mock(OrderBookingPort.class),
            orderPayments, mock(CoachSchedule.class), mock(BookingHistoryRepository.class), vouchers);

    @Test
    void matchingPaymentIsCreditedOnceAndConsumesTheVoucher() {
        stubPendingAttempt("pending");
        when(ledger.insertReceipt(eq(30L), eq(10L), eq("vnpay"), eq("TX1"), any(), eq("VND"), eq("verified"),
                eq("not_required"), any(), any())).thenReturn(100L);

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "120000"))).isEqualTo(NoticeResult.APPLIED);

        verify(ledger).insertCollection(10, 100);
        verify(ledger).resolveAttempt(30, "succeeded");
        verify(orderPayments).markOrderCollected(10L);
        verify(vouchers).settleOnCollection(10, new BigDecimal("120000.0000"));
        verifyNoInteractions(bookings);
    }

    @Test
    void lateSuccessForAFailedAttemptGoesToReconciliation() {
        stubPendingAttempt("failed");

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "120000"))).isEqualTo(NoticeResult.RECONCILIATION_REQUIRED);

        verify(ledger).markAttemptReconciliation(30);
        verify(ledger, never()).insertCollection(anyLong(), anyLong());
        verify(vouchers, never()).settleOnCollection(anyLong(), any());
    }

    @Test
    void wrongAmountKeepsEvidenceInReconciliationWithoutCrediting() {
        stubPendingAttempt("pending");

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "1000"))).isEqualTo(NoticeResult.RECONCILIATION_REQUIRED);

        verify(ledger).insertReceipt(eq(30L), eq(10L), eq("vnpay"), eq("TX1"), any(), eq("VND"), eq("verified"),
                eq("pending"), any(), any());
        verify(ledger).markAttemptReconciliation(30);
        verify(ledger, never()).insertCollection(anyLong(), anyLong());
        verify(vouchers, never()).settleOnCollection(anyLong(), any());
    }

    @Test
    void anOpenZaloPayHoldIsPromotedInsteadOfInsertedAgain() {
        stubPendingAttempt("pending");
        var hold = new TransactionRow(100, 30L, 10L, null, null, "zalopay", null, "receipt", null,
                new BigDecimal("120000"), "VND", "unverified", "not_required", "zalopay:create:ZP", T, null, null,
                null, null, null);
        when(ledger.receiptOfAttempt(30)).thenReturn(Optional.of(hold));
        when(ledger.finalizeOpenZaloPayReceipt(eq(100L), eq("TX1"), any(), eq("VND"), eq("verified"),
                eq("not_required"), any(), any())).thenReturn(true);

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "120000"))).isEqualTo(NoticeResult.APPLIED);

        verify(ledger).insertCollection(10, 100);
        verify(ledger, never()).insertReceipt(any(), any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void repeatedProviderTransactionIsADuplicate() {
        stubPendingAttempt("pending");
        when(ledger.externalReferenceRecorded("vnpay", "TX1")).thenReturn(true);

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "120000"))).isEqualTo(NoticeResult.DUPLICATE);
        verify(ledger, never()).insertReceipt(any(), any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void failedPaymentResolvesTheAttemptAndReleasesTheVoucher() {
        stubPendingAttempt("pending");

        assertThat(settlement.accept(notice(Outcome.FAILED, null))).isEqualTo(NoticeResult.FAILED_RECORDED);

        verify(ledger).resolveAttempt(30, "failed");
        verify(vouchers).releaseHeld(10);
    }

    @Test
    void lateFailureForAResolvedAttemptChangesNothing() {
        stubPendingAttempt("succeeded");

        assertThat(settlement.accept(notice(Outcome.FAILED, null))).isEqualTo(NoticeResult.DUPLICATE);
        verify(ledger, never()).resolveAttempt(anyLong(), any());
        verifyNoInteractions(vouchers);
    }

    @Test
    void unknownAttemptIsKeptForReconciliation() {
        when(ledger.findAttemptByProviderReference("HSF30")).thenReturn(Optional.empty());

        assertThat(settlement.accept(notice(Outcome.SUCCEEDED, "120000"))).isEqualTo(NoticeResult.RECONCILIATION_REQUIRED);
        verify(ledger).insertReceipt(eq(null), eq(null), eq("vnpay"), eq("TX1"), any(), eq("VND"), eq("verified"),
                eq("pending"), any(), any());
    }

    private void stubPendingAttempt(String status) {
        var attempt = new AttemptRow(30, 10, "online", new BigDecimal("120000"), "req-1", "HSF30", status, T, null);
        var order = new OrderRow(10, 1, null, 9L, "standalone", "awaiting_collection", new BigDecimal("120000.0000"), "VND");
        when(ledger.findAttemptByProviderReference("HSF30")).thenReturn(Optional.of(attempt));
        when(ledger.findOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockAttempt(30)).thenReturn(Optional.of(attempt));
        when(ledger.collectionOf(10)).thenReturn(Optional.empty());
        when(ledger.receiptOfAttempt(30)).thenReturn(Optional.empty());
    }

    private static VerifiedPaymentNotice notice(Outcome outcome, String amount) {
        return new VerifiedPaymentNotice("vnpay", "HSF30", outcome == Outcome.SUCCEEDED ? "TX1" : null, outcome,
                amount == null ? null : new BigDecimal(amount), "VND", T, "vnpay:ipn:TX1");
    }
}
