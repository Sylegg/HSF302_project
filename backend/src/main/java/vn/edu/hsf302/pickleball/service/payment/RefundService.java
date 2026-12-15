package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.ManualConversion;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Pickup;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;

/** New refunds are manual. Only pre-migration gateway refunds may be queried. */
@Service
public class RefundService {
    private static final int REASON_MAX = 500;

    private final RefundLedger ledger;
    private final PaymentGateway gateway;

    public RefundService(RefundLedger ledger, PaymentGateway gateway) {
        this.ledger = ledger;
        this.gateway = gateway;
    }

    public PageView<RefundView> list(Actor actor, PageQuery page) {
        requireAdmin(actor);
        return ledger.list(page);
    }

    public RefundView request(Actor actor, long orderId, RefundRequest request) {
        requireAdmin(actor);
        validate(request);
        return ledger.request(orderId, amount(request.requestedAmount()), request.reason().strip(), null, request.payout());
    }

    public List<RefundView> mine(Actor actor, long orderId) {
        requireCustomer(actor);
        return ledger.mine(orderId, actor.accountId());
    }

    public RefundView requestMine(Actor actor, long orderId, RefundRequest request) {
        requireCustomer(actor);
        validate(request);
        if (request.requestedAmount() != null) {
            throw ContractException.validation("Hệ thống tính số tiền từ biên nhận của đơn.");
        }
        return ledger.request(orderId, null, request.reason().strip(), actor.accountId(), request.payout());
    }

    private static void requireCustomer(Actor actor) {
        if (actor == null || !"customer".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ khách hàng được gửi yêu cầu cho đơn của mình.");
        }
    }

    private static void validate(RefundRequest request) {
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu hoàn tiền.");
        if (request.reason() == null || request.reason().isBlank() || request.reason().length() > REASON_MAX) {
            throw ContractException.validation("Lý do hoàn tiền bắt buộc và tối đa 500 ký tự.");
        }
    }

    public RefundView approve(Actor actor, long refundId) {
        requireAdmin(actor);
        return ledger.approve(refundId, actor.accountId());
    }

    public Pickup pickup(Actor actor, long orderId) {
        if (actor != null && "admin".equals(actor.role())) return ledger.pickup(orderId, null);
        requireCustomer(actor);
        return ledger.pickup(orderId, actor.accountId());
    }

    public Payout recipient(Actor actor, long id) {
        requireAdmin(actor);
        return ledger.recipient(id);
    }

    public RefundView choose(Actor actor, long orderId, long id, Payout payout) {
        requireCustomer(actor);
        return ledger.choose(orderId, id, actor.accountId(), payout);
    }

    public RefundView convert(Actor actor, long id, ManualConversion request) {
        requireAdmin(actor);
        if (request == null || !request.confirmedClosedUnpaid() || request.reference() == null
                || request.reference().strip().length() < 4 || request.reference().length() > 160) {
            throw ContractException.validation("Cần mã chứng cứ đối soát xác nhận lệnh cũ đã kết thúc và chưa chi tiền.");
        }
        return ledger.convert(id, actor.accountId(), request.reference().strip(), request.payout());
    }

    public RefundView recordResult(Actor actor, long refundId, RefundResultRequest request) {
        requireAdmin(actor);
        String evidence = request == null ? null : request.evidenceRef();
        var lookup = ledger.gatewayLookup(refundId);
        if (lookup != null) {
            if (!gateway.enabled()) throw ContractException.temporarilyUnavailable();
            var current = ledger.read(refundId);
            if (!"approved".equals(current.outcome()) && !"reconciliation".equals(current.outcome())) return current;
            if (!lookup.attributable()) {
                return ledger.markGatewayResult(refundId, false, null);
            }
            var result = gateway.queryRefund(lookup.descriptor());
            if (result.outcome() == Outcome.SUCCEEDED) {
                return ledger.complete(refundId, result.amount(), result.evidenceRef(), gateway.scope(),
                        result.externalReference());
            }
            if (result.outcome() == Outcome.FAILED) return ledger.markGatewayResult(refundId, true, result.evidenceRef());
            return ledger.read(refundId).withNotice(result.notice() == null
                    ? "VNPay chưa xác nhận hoàn tiền. Hãy kiểm tra lại sau." : result.notice());
        }
        if (request == null) throw ContractException.validation("Cần xác nhận cách trả tiền cho khách.");
        return ledger.paid(refundId, actor.accountId(), evidence == null ? null : evidence.strip(), request.cashPaid());
    }

    public RefundView reject(Actor actor, long refundId, RefundResultRequest request) {
        requireAdmin(actor);
        String reason = request == null ? null : request.evidenceRef();
        if (reason == null || reason.isBlank() || reason.length() > 500) {
            throw ContractException.validation("Cần nêu lý do từ chối cho khách, tối đa 500 ký tự.");
        }
        return ledger.reject(refundId, reason.strip(), actor.accountId());
    }

    private static BigDecimal amount(String value) {
        if (value == null || value.isBlank()) return null;
        if (!value.matches("[0-9]{1,15}(\\.[0-9]{1,4})?")) {
            throw ContractException.validation("Số tiền hoàn phải là chuỗi thập phân dương theo DECIMAL(19,4).");
        }
        return new BigDecimal(value);
    }

    private static void requireAdmin(Actor actor) {
        if (actor == null || !"admin".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Admin được quản lý hoàn tiền.");
        }
    }
}
