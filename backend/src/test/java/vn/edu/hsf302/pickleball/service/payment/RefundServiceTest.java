package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.payment.RefundLedger.Approval;
import vn.edu.hsf302.pickleball.service.payment.RefundLedger.GatewayLookup;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.RefundDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.RefundResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;

class RefundServiceTest {
    private static final Instant T = Instant.parse("2026-12-13T03:00:00Z");
    private static final Actor ADMIN = new Actor(1, "admin", null);
    private static final RefundDescriptor DESCRIPTOR =
            new RefundDescriptor(200, "HSF30", "TX1", new BigDecimal("150000"), false, T, null);

    private final RefundLedger ledger = mock(RefundLedger.class);
    private final PaymentGateway gateway = mock(PaymentGateway.class);
    private final RefundService service = new RefundService(ledger, gateway, false);

    @Test
    void customerCannotSetAmountOrApprove() {
        Actor customer = new Actor(9, "customer", null);
        assertThatThrownBy(() -> service.requestMine(customer, 10, new RefundRequest("Thu sai", "1")))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.requestMine(customer, 10, new RefundRequest(" ", null)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.approve(customer, 200))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        service.requestMine(customer, 10, new RefundRequest(" Thu sai ", null));
        verify(ledger).request(10, null, "Thu sai", 9L);
        verify(gateway, never()).refund(any());
    }

    @Test
    void providerRefundIsSentOnlyByTheFirstApproval() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.approve(eq(200L), eq(1L), any())).thenReturn(new Approval(view("approved"), null));

        service.approve(ADMIN, 200);

        verify(gateway, never()).refund(any());
    }

    @Test
    void unattributableLookupIsNotTakenAsThisRefund() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.read(200)).thenReturn(view("approved"));
        when(ledger.gatewayLookup(200)).thenReturn(new GatewayLookup(DESCRIPTOR, false));

        service.recordResult(ADMIN, 200, null);

        verify(gateway, never()).queryRefund(any());
        verify(ledger, never()).complete(anyLong(), any(), any(), any(), any());
        verify(ledger).markGatewayResult(200, false, null);
    }

    @Test
    void attributableLookupCompletesWithTheProviderAmount() {
        when(gateway.enabled()).thenReturn(true);
        when(gateway.scope()).thenReturn("vnpay");
        when(ledger.read(200)).thenReturn(view("approved"));
        when(ledger.gatewayLookup(200)).thenReturn(new GatewayLookup(DESCRIPTOR, true));
        when(gateway.queryRefund(DESCRIPTOR))
                .thenReturn(new RefundResult(Outcome.SUCCEEDED, "R1", new BigDecimal("150000"), "vnpay:refund:q"));

        service.recordResult(ADMIN, 200, null);

        verify(ledger).complete(200, new BigDecimal("150000"), "vnpay:refund:q", "vnpay", "R1");
    }

    @Test
    void unsignedSandboxErrorCompletesLocallyOnlyWhenTheDevFallbackIsOn() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.read(200)).thenReturn(view("reconciliation"));
        when(ledger.gatewayLookup(200)).thenReturn(new GatewayLookup(DESCRIPTOR, true));
        when(gateway.queryRefund(DESCRIPTOR))
                .thenReturn(new RefundResult(Outcome.UNKNOWN, null, null, "vnpay:unsigned:99"));
        when(ledger.complete(eq(200L), isNull(), eq("local:vnpay:unsigned:99"), isNull(), isNull()))
                .thenReturn(view("completed"));

        new RefundService(ledger, gateway, false).recordResult(ADMIN, 200, null);
        verify(ledger, never()).complete(anyLong(), any(), any(), any(), any());

        new RefundService(ledger, gateway, true).recordResult(ADMIN, 200, null);
        verify(ledger).complete(eq(200L), isNull(), eq("local:vnpay:unsigned:99"), isNull(), isNull());
    }

    @Test
    void approvedGatewayRefundIsRejectedOnlyWhenThePaymentIsConfirmedUnrefunded() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.read(200)).thenReturn(view("reconciliation"));
        when(ledger.gatewayLookup(200)).thenReturn(new GatewayLookup(DESCRIPTOR, true));
        when(gateway.query(any())).thenReturn(notice(Outcome.UNKNOWN));

        assertThatThrownBy(() -> service.reject(ADMIN, 200, new RefundResultRequest("ticket-1")))
                .isInstanceOf(ContractException.class);
        verify(ledger, never()).reject(anyLong(), any());

        when(gateway.query(any())).thenReturn(notice(Outcome.SUCCEEDED));
        service.reject(ADMIN, 200, new RefundResultRequest("ticket-1"));
        verify(ledger).reject(200, "ticket-1");
    }

    private static RefundView view(String outcome) {
        return new RefundView("200", "10", "150000", null, "VND", outcome, null, null, null);
    }

    private static VerifiedPaymentNotice notice(Outcome outcome) {
        return new VerifiedPaymentNotice("vnpay", "HSF30", "TX1", outcome, new BigDecimal("300000"), "VND", T, "q");
    }
}
