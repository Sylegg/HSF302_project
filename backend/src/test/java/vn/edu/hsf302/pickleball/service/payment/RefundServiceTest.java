package vn.edu.hsf302.pickleball.service.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.payment.RefundLedger.SettledRefund;

class RefundServiceTest {
    private static final Actor ADMIN = new Actor(1, "admin", null);
    private static final Payout ACCOUNT = new Payout("transfer", "Vietcombank", "001234567", "Nguyễn Văn A");

    private final RefundLedger ledger = mock(RefundLedger.class);
    private final RefundMailer mailer = mock(RefundMailer.class);
    private final RefundService service = new RefundService(ledger, mailer);

    @Test
    void customerMustNameAListedBankAndCannotSetTheAmount() {
        Actor customer = new Actor(9, "customer", null);
        assertThatThrownBy(() -> service.requestMine(customer, 10, new RefundRequest("Thu sai", "1", ACCOUNT)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.requestMine(customer, 10, new RefundRequest("Thu sai", null)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.approve(customer, 200))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThatThrownBy(() -> service.confirmCash(new Actor(4, "staff", 8L), 7, 200))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);

        service.requestMine(customer, 10, new RefundRequest(" Thu sai ", null, ACCOUNT));
        service.requestMine(customer, 10, new RefundRequest("Thu sai", null, new Payout("cash", null, null, null)));

        verify(ledger).request(10, null, "Thu sai", 9L, ACCOUNT);
        verify(ledger).request(10, null, "Thu sai", 9L, new Payout("cash", null, null, null));
    }

    @Test
    void approvalClosesTheRefundAndEmailsTheAccount() {
        var settled = new SettledRefund(view("completed"), ACCOUNT);
        when(ledger.settle(200, 1)).thenReturn(settled);
        when(mailer.notify(settled.view(), ACCOUNT)).thenReturn(null);

        var result = service.approve(ADMIN, 200);

        assertThat(result.outcome()).isEqualTo("completed");
        assertThat(result.notice()).isNull();
        verify(mailer).notify(settled.view(), ACCOUNT);
    }

    @Test
    void emailFailureDoesNotUndoTheSettlement() {
        var settled = new SettledRefund(view("completed"), ACCOUNT);
        when(ledger.settle(200, 1)).thenReturn(settled);
        when(mailer.notify(settled.view(), ACCOUNT)).thenReturn("Đã duyệt hoàn tiền nhưng chưa gửi được email cho khách.");

        var result = service.approve(ADMIN, 200);

        assertThat(result.outcome()).isEqualTo("completed");
        assertThat(result.notice()).contains("email");
    }

    private static RefundView view(String outcome) {
        return new RefundView("200", "10", "150000", "150000", "VND", outcome, null, null, null, null, null);
    }
}
