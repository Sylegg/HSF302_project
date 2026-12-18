package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.ArgumentMatchers.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentAttemptRequest;
import vn.edu.hsf302.pickleball.entity.payment.PaymentChannel;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;

class PaymentCollectionServiceTest {
    private final PaymentLedgerStore ledger = mock(PaymentLedgerStore.class);
    private final PaymentGateway gateway = mock(PaymentGateway.class);
    private final PaymentCollectionService service = new PaymentCollectionService(ledger, mock(BookingService.class),
            mock(OrderPaymentPort.class), mock(PaymentSettlement.class), gateway, "HSF",
            mock(jakarta.persistence.EntityManager.class));

    @Test
    void onlyCustomersStartOnlinePayments() {
        assertThatThrownBy(() -> service.startOnline(new Actor(1, "staff", 1L), 10, new PaymentAttemptRequest("r", null), null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(ledger);
    }

    @Test
    void disabledGatewayIsTemporarilyUnavailable() {
        when(gateway.enabled()).thenReturn(false);
        assertThatThrownBy(() -> service.startOnline(new Actor(9, "customer", null), 10, new PaymentAttemptRequest("r", null), null))
                .isInstanceOfSatisfying(ContractException.class,
                        error -> assertThat(error.code()).isEqualTo("TEMPORARILY_UNAVAILABLE"));
        verifyNoInteractions(ledger);
    }

    @Test
    void reopensLiveAttemptWithNewBrowserReference() {
        var amount = new BigDecimal("100000");
        var order = new OrderRow(10, 1, null, 9L, "standalone", "awaiting_collection", amount, "VND");
        var now = LocalDateTime.parse("2026-12-15T02:05:00");
        var pending = new AttemptRow(33, 10, "online", amount, "old-tab", "HSF33", "pending",
                Instant.parse("2026-12-15T02:00:00Z"), null);
        when(gateway.enabled()).thenReturn(true);
        when(ledger.findOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockOrder(10)).thenReturn(Optional.of(order));
        when(ledger.nowUtc()).thenReturn(now);
        when(ledger.findLivePendingOnlineAttempt(10, now.minusMinutes(15))).thenReturn(Optional.of(pending));
        when(gateway.start(any(), anyString())).thenReturn("https://sandbox.vnpayment.vn/test");

        var result = service.startOnline(new Actor(9, "customer", null), 10,
                new PaymentAttemptRequest("new-tab", "NCB"), "127.0.0.1");

        assertThat(result.created()).isFalse();
        assertThat(result.view().attemptId()).isEqualTo("33");
        assertThat(result.view().redirectUrl()).isNotBlank();
        verify(ledger, never()).insertAttempt(anyLong(), anyString(), any(), anyString(), anyString());
    }

    @Test
    void liveZaloPayAttemptIsNotOpenedAsVnPay() {
        var amount = new BigDecimal("100000");
        var order = new OrderRow(10, 1, null, 9L, "standalone", "awaiting_collection", amount, "VND");
        var now = LocalDateTime.parse("2026-12-15T02:05:00");
        var pending = new AttemptRow(33, 10, "online", amount, "old-tab", "261216_ZPabcd1234o10a33", "pending",
                Instant.parse("2026-12-15T02:00:00Z"), null);
        when(gateway.enabled()).thenReturn(true);
        when(ledger.findOrder(10)).thenReturn(Optional.of(order));
        when(ledger.lockOrder(10)).thenReturn(Optional.of(order));
        when(ledger.nowUtc()).thenReturn(now);
        when(ledger.findAttempt(10, "new-tab")).thenReturn(Optional.empty());
        when(ledger.findLivePendingOnlineAttempt(10, now.minusMinutes(15))).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> service.startOnline(new Actor(9, "customer", null), 10,
                new PaymentAttemptRequest("new-tab", null), "127.0.0.1"))
                .isInstanceOfSatisfying(ContractException.class,
                        error -> assertThat(error.code()).isEqualTo("STATE_CONFLICT"));
        verify(gateway, never()).start(any(), anyString());
    }

    @Test
    void venueCollectionInputIsValidated() {
        assertThat(PaymentCollectionService.venueChannel("cash")).isEqualTo(PaymentChannel.CASH);
        assertThat(PaymentCollectionService.venueChannel("bank_transfer")).isEqualTo(PaymentChannel.BANK_TRANSFER);
        assertThatThrownBy(() -> PaymentCollectionService.venueChannel("online")).isInstanceOf(ContractException.class);

        assertThat(PaymentCollectionService.amount("120000.5")).isEqualByComparingTo(new BigDecimal("120000.5"));
        assertThatThrownBy(() -> PaymentCollectionService.amount("0")).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.amount("-1")).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.amount("1.23456")).isInstanceOf(ContractException.class);

        assertThatThrownBy(() -> PaymentCollectionService.currency("vnd")).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.reference(" ")).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.reference("x".repeat(201))).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.reference("booking:cash:10")).isInstanceOf(ContractException.class);
    }

    @Test
    void bankTransferRequiresEvidenceButCashDoesNot() {
        assertThat(PaymentCollectionService.evidence(null, false)).isNull();
        assertThat(PaymentCollectionService.evidence(" FT123 ", true)).isEqualTo("FT123");
        assertThatThrownBy(() -> PaymentCollectionService.evidence(" ", true)).isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PaymentCollectionService.evidence("x".repeat(501), false))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void returnLooksUpOnlyTheSignedInOwnersMatchingProviderReference() {
        var customer = new Actor(9L,"customer",null);
        for (long id : new long[]{41L,42L}) {
            String reference = "HSF" + id;
            when(ledger.findAttemptByProviderReference(reference)).thenReturn(Optional.of(
                    new AttemptRow(id,id,"online",BigDecimal.TEN,"req",reference,"pending",Instant.now(),null)));
            when(ledger.findOrder(id)).thenReturn(Optional.of(
                    new OrderRow(id,1L,null,9L,"additional","awaiting_collection",BigDecimal.TEN,"VND")));
        }
        assertThat(service.returnedStatus(customer,"vnpay","HSF42").orElseThrow().orderId()).isEqualTo("42");
        assertThat(service.returnedStatus(customer,"vnpay","HSF41").orElseThrow().orderId()).isEqualTo("41");
        assertThat(service.returnedStatus(customer,"zalopay","HSF41")).isEmpty();
        assertThat(service.returnedStatus(new Actor(8L,"customer",null),"vnpay","HSF41")).isEmpty();
        assertThat(service.returnedStatus(customer,"vnpay","other")).isEmpty();
    }
}
