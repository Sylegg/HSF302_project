package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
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
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;

/**
 * UC-028 orchestration. The provider refund is sent only by the call that recorded the first approval, outside any
 * database transaction. Later calls only look the refund up again (record-result) and never resend it.
 */
@Service
public class RefundService {
    private static final Logger LOG = LoggerFactory.getLogger(RefundService.class);
    private static final int REASON_MAX = 500;
    private static final int EVIDENCE_MAX = 500;
    /** Unsigned sandbox reply: the refund API is not enabled, so there is no transaction to reconcile. */
    private static final String SANDBOX_REFUND_UNAVAILABLE = "vnpay:unsigned:99";

    private final RefundLedger ledger;
    private final PaymentGateway gateway;
    private final boolean sandboxRefundFallback;

    public RefundService(RefundLedger ledger, PaymentGateway gateway,
                         @Value("${booking.simulated-payment.enabled:false}") boolean sandboxRefundFallback) {
        this.ledger = ledger;
        this.gateway = gateway;
        this.sandboxRefundFallback = sandboxRefundFallback;
    }

    public PageView<RefundView> list(Actor actor, PageQuery page) {
        requireAdmin(actor);
        return ledger.list(page);
    }

    public RefundView request(Actor actor, long orderId, RefundRequest request) {
        requireAdmin(actor);
        validate(request);
        return ledger.request(orderId, amount(request.requestedAmount()), request.reason().strip(), null);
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
        return ledger.request(orderId, null, request.reason().strip(), actor.accountId());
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
        var approval = ledger.approve(refundId, actor.accountId(), "admin" + actor.accountId());
        var descriptor = approval.gatewayRefund();
        if (descriptor == null || !gateway.enabled()) return approval.view();
        var result = gateway.refund(descriptor);
        if (sandboxUnavailable(result)) return completeSandboxRefund(refundId, result);
        return switch (result.outcome()) {
            case SUCCEEDED -> ledger.complete(refundId, result.amount(), result.evidenceRef(), gateway.scope(),
                    result.externalReference());
            case FAILED, NOT_FOUND, UNKNOWN -> ledger.markGatewayResult(refundId, false, result.evidenceRef());
        };
    }

    /**
     * Gateway receipts: the result comes from a provider lookup, never from the caller. Venue receipts: the Admin
     * attaches the evidence of the money handed back (cash slip or transfer reference).
     */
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
            if (sandboxUnavailable(result)) return completeSandboxRefund(refundId, result);
            if (result.outcome() == Outcome.SUCCEEDED) {
                return ledger.complete(refundId, result.amount(), result.evidenceRef(), gateway.scope(),
                        result.externalReference());
            }
            if (result.outcome() == Outcome.FAILED) return ledger.markGatewayResult(refundId, true, result.evidenceRef());
            return ledger.read(refundId);
        }
        return ledger.complete(refundId, null, evidence(evidence), null, null);
    }

    /**
     * Declines a refund that was never paid out. For an approved gateway refund the provider must first confirm
     * the original payment is still unrefunded; otherwise the refund stays for reconciliation.
     */
    public RefundView reject(Actor actor, long refundId, RefundResultRequest request) {
        requireAdmin(actor);
        String evidence = evidence(request == null ? null : request.evidenceRef());
        var current = ledger.read(refundId);
        if ("completed".equals(current.outcome())) {
            throw ContractException.stateConflict("Khoản hoàn đã hoàn tất, không thể từ chối.");
        }
        if ("rejected".equals(current.outcome())) return current;
        var lookup = ledger.gatewayLookup(refundId);
        if (lookup != null && !"requested".equals(current.outcome())) {
            if (!gateway.enabled()) throw ContractException.temporarilyUnavailable();
            var descriptor = lookup.descriptor();
            var payment = gateway.query(new AttemptDescriptor(0, 0, descriptor.providerReference(), descriptor.amount(),
                    "VND", descriptor.originalRequestedAt(), descriptor.originalRequestedAt(), null));
            if (payment.outcome() != Outcome.SUCCEEDED) {
                throw ContractException.stateConflict("Cổng thanh toán chưa xác nhận giao dịch gốc chưa được hoàn.");
            }
        }
        return ledger.reject(refundId, evidence);
    }

    /**
     * Dev profile only. VNPay sandbox answers refund and querydr with unsigned code 99, so the approved amount is
     * recorded locally and loyalty still follows the refund. A signed gateway result is never replaced.
     */
    private boolean sandboxUnavailable(PaymentGateway.RefundResult result) {
        return sandboxRefundFallback && result != null && SANDBOX_REFUND_UNAVAILABLE.equals(result.evidenceRef());
    }

    private RefundView completeSandboxRefund(long refundId, PaymentGateway.RefundResult result) {
        LOG.warn("VNPay sandbox did not accept the refund call ({}); recording the approved amount locally",
                result.evidenceRef());
        return ledger.complete(refundId, null, "local:" + result.evidenceRef(), null, null);
    }

    private static String evidence(String value) {
        if (value == null || value.isBlank() || value.length() > EVIDENCE_MAX) {
            throw ContractException.validation("Cần evidenceRef (tối đa 500 ký tự) làm bằng chứng.");
        }
        return value.strip();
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
