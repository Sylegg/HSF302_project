package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentAttemptRequest;
import vn.edu.hsf302.pickleball.entity.payment.PaymentChannel;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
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
}
