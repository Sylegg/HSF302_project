package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.HoldState;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.service.CourtSchedule;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.PaymentSettlement.NoticeResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

/** Principal Orders: the Booking lock comes first and a valid online hold is confirmed by the payment. */
class PaymentSettlementBookingTest {
    private static final Instant T = Instant.parse("2026-12-13T03:00:00Z");
    private static final LocalDateTime NOW = LocalDateTime.parse("2026-12-13T03:05:00");

    private final PaymentLedgerStore ledger = mock(PaymentLedgerStore.class);
    private final BookingService bookings = mock(BookingService.class);
    private final OrderBookingPort bookingOrders = mock(OrderBookingPort.class);
    private final CoachSchedule coaches = mock(CoachSchedule.class);
    private final BookingHistoryRepository histories = mock(BookingHistoryRepository.class);
    private final VoucherApplicationService vouchers = mock(VoucherApplicationService.class);
    private final PaymentSettlement settlement = new PaymentSettlement(ledger, bookings, bookingOrders,
            mock(OrderPaymentPort.class), coaches, histories, vouchers);
    private final Booking booking = mock(Booking.class);

    @Test
    void paymentWithinTheHoldConfirmsTheBooking() {
        stub(new HoldState("held", "online", 1, 0, T.plusSeconds(600)));

        assertThat(settlement.accept(notice())).isEqualTo(NoticeResult.APPLIED);

        verify(bookingOrders).markCollected(3L);
        verify(booking).confirm(NOW);
        verify(coaches).transition(3L, "held", "confirmed");
        verify(ledger).allocateHeldCourts(3L);
        verify(histories).save(any());
        verify(vouchers).settleOnCollection(10, new BigDecimal("120000.0000"));
    }

    @Test
    void paymentAfterTheHoldExpiredIsKeptForReconciliation() {
        stub(new HoldState("held", "online", 0, 1, T.minusSeconds(60)));

        assertThat(settlement.accept(notice())).isEqualTo(NoticeResult.RECONCILIATION_REQUIRED);

        verify(ledger).markAttemptReconciliation(30);
        verify(ledger, never()).insertCollection(anyLong(), anyLong());
        verify(booking, never()).confirm(any());
        verify(bookingOrders, never()).markCollected(anyLong());
    }

    private void stub(HoldState hold) {
        var attempt = new AttemptRow(30, 10, "online", new BigDecimal("120000"), "req-1", "HSF30", "pending", T, null);
        var order = new OrderRow(10, 1, 3L, 9L, "principal", "awaiting_collection", new BigDecimal("120000.0000"), "VND");
        var decision = mock(CourtSchedule.Decision.class);
        when(decision.nowUtc()).thenReturn(NOW);
        when(booking.getId()).thenReturn(3L);
        when(booking.isHeld()).thenReturn(true);
        when(bookings.lock(3L, List.of())).thenReturn(new BookingService.Locked(booking, decision, List.of()));
        when(ledger.findAttemptByProviderReference("HSF30")).thenReturn(Optional.of(attempt));
        when(ledger.findOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockAttempt(30)).thenReturn(Optional.of(attempt));
        when(ledger.collectionOf(10)).thenReturn(Optional.empty());
        when(ledger.receiptOfAttempt(30)).thenReturn(Optional.empty());
        when(ledger.holdState(3L, NOW)).thenReturn(hold);
        when(ledger.insertReceipt(eq(30L), eq(10L), eq("vnpay"), eq("TX1"), any(), eq("VND"), eq("verified"),
                eq("not_required"), any(), any())).thenReturn(100L);
    }

    private static VerifiedPaymentNotice notice() {
        return new VerifiedPaymentNotice("vnpay", "HSF30", "TX1", Outcome.SUCCEEDED, new BigDecimal("120000"), "VND",
                T, "vnpay:ipn:TX1");
    }
}
