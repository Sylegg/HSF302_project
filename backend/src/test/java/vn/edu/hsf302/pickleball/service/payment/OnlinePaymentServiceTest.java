package vn.edu.hsf302.pickleball.service.payment;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

class OnlinePaymentServiceTest {
    private static final LocalDateTime NOW = LocalDateTime.parse("2026-12-13T03:30:00");
    private static final Instant NOW_INSTANT = Instant.parse("2026-12-13T03:30:00Z");

    private final PaymentLedgerStore ledger = mock(PaymentLedgerStore.class);
    private final PaymentSettlement settlement = mock(PaymentSettlement.class);
    private final PaymentGateway gateway = mock(PaymentGateway.class);
    private final OnlinePaymentService service = new OnlinePaymentService(ledger, settlement, gateway,
            mock(vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway.class));

    @Test
    void pollLooksOnlyAtTheLastDayAndAppliesFinalResults() {
        var attempt = attempt("HSF1", NOW_INSTANT.minusSeconds(300));
        when(gateway.enabled()).thenReturn(true);
        when(ledger.nowUtc()).thenReturn(NOW);
        when(ledger.pendingOnlineAttempts(NOW.minusHours(24), NOW.minusMinutes(2), 20)).thenReturn(List.of(attempt));
        var success = notice("HSF1", Outcome.SUCCEEDED);
        when(gateway.query(any())).thenReturn(success);

        service.pollPending(Duration.ofMinutes(2), 20);

        verify(settlement).accept(success);
    }

    @Test
    void notFoundIsMarkedFailedOnlyAfterTheAbandonWindow() {
        var recent = attempt("HSF1", NOW_INSTANT.minusSeconds(300));
        var old = attempt("HSF2", NOW_INSTANT.minus(OnlinePaymentService.ABANDONED_AFTER).minusSeconds(60));
        when(gateway.enabled()).thenReturn(true);
        when(ledger.nowUtc()).thenReturn(NOW);
        when(ledger.pendingOnlineAttempts(any(), any(), org.mockito.ArgumentMatchers.anyInt()))
                .thenReturn(List.of(recent, old));
        when(gateway.query(any())).thenAnswer(call -> notice(
                ((PaymentGateway.AttemptDescriptor) call.getArgument(0)).providerReference(), Outcome.NOT_FOUND));

        service.pollPending(Duration.ofMinutes(2), 20);

        verify(settlement).accept(argThat(n -> n.attemptReference().equals("HSF2") && n.outcome() == Outcome.FAILED));
        verify(settlement, never()).accept(argThat(n -> n.attemptReference().equals("HSF1")));
    }

    @Test
    void unknownResultsAndADisabledGatewayChangeNothing() {
        when(gateway.enabled()).thenReturn(false);
        service.pollPending(Duration.ofMinutes(2), 20);
        verify(ledger, never()).pendingOnlineAttempts(any(), any(), org.mockito.ArgumentMatchers.anyInt());

        when(gateway.enabled()).thenReturn(true);
        when(ledger.nowUtc()).thenReturn(NOW);
        when(ledger.pendingOnlineAttempts(any(), any(), org.mockito.ArgumentMatchers.anyInt()))
                .thenReturn(List.of(attempt("HSF1", NOW_INSTANT.minusSeconds(3600))));
        when(gateway.query(any())).thenReturn(notice("HSF1", Outcome.UNKNOWN));
        service.pollPending(Duration.ofMinutes(2), 20);
        verify(settlement, never()).accept(any());
    }

    private static AttemptRow attempt(String reference, Instant requestedAt) {
        return new AttemptRow(30, 10, "online", new BigDecimal("120000"), "req-" + reference, reference, "pending",
                requestedAt, null);
    }

    private static VerifiedPaymentNotice notice(String reference, Outcome outcome) {
        return new VerifiedPaymentNotice("vnpay", reference, null, outcome, null, "VND", null, "q");
    }
}
