package vn.edu.hsf302.pickleball.service.payment;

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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.payment.RefundLedger.GatewayLookup;
import vn.edu.hsf302.pickleball.service.payment.RefundLedger.ZaloPayRefundCommand;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway.RefundStatus;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway.RefundSubmission;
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
    private final ZaloPayGateway zaloPay = mock(ZaloPayGateway.class);
    private final RefundService service = new RefundService(ledger, gateway, zaloPay);

    @BeforeEach
    void cashRefundsDoNotOpenZaloPay() {
        when(ledger.openZaloPayRefund(anyLong())).thenReturn(Optional.empty());
    }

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
        verify(ledger).request(10, null, "Thu sai", 9L, null);
        verify(gateway, never()).refund(any());
    }

    @Test
    void manualApprovalNeverCallsGateway() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.approve(200, 1)).thenReturn(view("approved"));

        service.approve(ADMIN, 200);
        verify(ledger).approve(200, 1);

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
    void unverifiedLookupReportsProblemWithoutResendingOrChangingTheRefund() {
        when(gateway.enabled()).thenReturn(true);
        when(ledger.read(200)).thenReturn(view("reconciliation"));
        when(ledger.gatewayLookup(200)).thenReturn(new GatewayLookup(DESCRIPTOR, true));
        when(gateway.queryRefund(DESCRIPTOR))
                .thenReturn(new RefundResult(Outcome.UNKNOWN, null, null, null, "Thiếu chữ ký"));
        var result = service.recordResult(ADMIN, 200, null);
        org.assertj.core.api.Assertions.assertThat(result.notice()).isEqualTo("Thiếu chữ ký");
        org.assertj.core.api.Assertions.assertThat(result.outcome()).isEqualTo("reconciliation");
        verify(gateway, never()).refund(any());
        verify(ledger, never()).complete(anyLong(), any(), any(), any(), any());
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
    void zaloPayRefundIsSubmittedThenCompletedFromTheQuery() {
        var command = new ZaloPayRefundCommand("zp-1", new BigDecimal("150000"), "Hoan tien", null, false);
        when(ledger.openZaloPayRefund(200)).thenReturn(Optional.of(command));
        when(zaloPay.enabled()).thenReturn(true);
        when(zaloPay.newMerchantRefundId(200)).thenReturn("261216_2554_R200");
        when(zaloPay.submitRefund("zp-1", new BigDecimal("150000"), "261216_2554_R200", "Hoan tien"))
                .thenReturn(new RefundSubmission(false, 3, "99", "processing"));
        when(ledger.rememberZaloPayRefund(200, "261216_2554_R200")).thenReturn(true);
        when(zaloPay.queryRefund("261216_2554_R200"))
                .thenReturn(new RefundStatus(Outcome.SUCCEEDED, "99", new BigDecimal("150000"), "ok", false));
        when(ledger.completeZaloPay(200, 1, new BigDecimal("150000"), "zalopay:refund:261216_2554_R200", "99"))
                .thenReturn(view("completed"));

        var result = service.recordResult(ADMIN, 200, null);

        org.assertj.core.api.Assertions.assertThat(result.outcome()).isEqualTo("completed");
        verify(gateway, never()).queryRefund(any());
        verify(gateway, never()).refund(any());
    }

    @Test
    void zaloPayTransportFailureIsRecordedLocallyWhenSimulationIsOn() {
        var command = new ZaloPayRefundCommand("zp-1", new BigDecimal("150000"), "Hoan tien", null, false);
        when(ledger.openZaloPayRefund(200)).thenReturn(Optional.of(command));
        when(zaloPay.enabled()).thenReturn(true);
        when(zaloPay.simulateRefundSuccess()).thenReturn(true);
        when(zaloPay.newMerchantRefundId(200)).thenReturn("261216_2554_R200");
        when(zaloPay.submitRefund("zp-1", new BigDecimal("150000"), "261216_2554_R200", "Hoan tien"))
                .thenReturn(new RefundSubmission(true, 0, null, "HTTP 403"));
        when(ledger.completeZaloPay(200, 1, new BigDecimal("150000"), "zalopay:simulated:261216_2554_R200",
                "261216_2554_R200")).thenReturn(view("completed"));

        var result = service.recordResult(ADMIN, 200, null);

        org.assertj.core.api.Assertions.assertThat(result.outcome()).isEqualTo("completed");
        org.assertj.core.api.Assertions.assertThat(result.notice()).contains("giả lập");
        verify(zaloPay, never()).queryRefund(any());
        verify(ledger, never()).rememberZaloPayRefund(anyLong(), any());
        verify(ledger, never()).markGatewayResult(anyLong(), org.mockito.ArgumentMatchers.anyBoolean(), any());
    }

    @Test
    void zaloPayProviderSuccessWinsOverSimulation() {
        var command = new ZaloPayRefundCommand("zp-1", new BigDecimal("150000"), "Hoan tien", null, false);
        when(ledger.openZaloPayRefund(200)).thenReturn(Optional.of(command));
        when(zaloPay.enabled()).thenReturn(true);
        when(zaloPay.simulateRefundSuccess()).thenReturn(true);
        when(zaloPay.newMerchantRefundId(200)).thenReturn("261216_2554_R200");
        when(zaloPay.submitRefund("zp-1", new BigDecimal("150000"), "261216_2554_R200", "Hoan tien"))
                .thenReturn(new RefundSubmission(false, 1, "99", "ok"));
        when(ledger.rememberZaloPayRefund(200, "261216_2554_R200")).thenReturn(true);
        when(zaloPay.queryRefund("261216_2554_R200"))
                .thenReturn(new RefundStatus(Outcome.SUCCEEDED, "99", new BigDecimal("150000"), "ok", false));
        when(ledger.completeZaloPay(200, 1, new BigDecimal("150000"), "zalopay:refund:261216_2554_R200", "99"))
                .thenReturn(view("completed"));

        service.recordResult(ADMIN, 200, null);

        verify(ledger).completeZaloPay(200, 1, new BigDecimal("150000"), "zalopay:refund:261216_2554_R200", "99");
        verify(ledger, never()).completeZaloPay(eq(200), eq(1L), any(), eq("zalopay:simulated:261216_2554_R200"), any());
    }

    @Test
    void zaloPayProcessingStaysOpenForAnotherQuery() {
        var command = new ZaloPayRefundCommand("zp-1", new BigDecimal("150000"), "Hoan tien", "261216_2554_R200", false);
        when(ledger.openZaloPayRefund(200)).thenReturn(Optional.of(command));
        when(zaloPay.enabled()).thenReturn(true);
        when(zaloPay.queryRefund("261216_2554_R200"))
                .thenReturn(new RefundStatus(Outcome.UNKNOWN, null, null, "processing", true));
        when(ledger.markGatewayResult(200, false, "zalopay:refund:261216_2554_R200")).thenReturn(view("reconciliation"));
        when(ledger.read(200)).thenReturn(view("reconciliation"));

        var result = service.recordResult(ADMIN, 200, null);

        org.assertj.core.api.Assertions.assertThat(result.notice()).isEqualTo("processing");
        verify(zaloPay, never()).submitRefund(any(), any(), any(), any());
        verify(ledger, never()).completeZaloPay(anyLong(), anyLong(), any(), any(), any());
    }

    @Test
    void manualPaymentRequiresProofAndAdministrator() {
        assertThatThrownBy(() -> service.recordResult(ADMIN, 200, null)).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.recipient(new Actor(9, "customer", null), 200))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        service.recordResult(ADMIN, 200, new RefundResultRequest(" slip-1 "));
        verify(ledger).paid(200, 1, "slip-1", false);
        verify(gateway, never()).refund(any());
        verify(gateway, never()).queryRefund(any());
    }

    private static RefundView view(String outcome) {
        return new RefundView("200", "10", "150000", null, "VND", outcome, null, null, null, null, null);
    }

    private static VerifiedPaymentNotice notice(Outcome outcome) {
        return new VerifiedPaymentNotice("vnpay", "HSF30", "TX1", outcome, new BigDecimal("300000"), "VND", T, "q");
    }
}
