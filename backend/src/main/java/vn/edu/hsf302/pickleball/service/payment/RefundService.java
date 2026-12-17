package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.ManualConversion;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Pickup;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.exception.ContractException;

/**
 * Every refund, including VNPay and ZaloPay receipts, is a manual bank transfer.
 * Admin approval means the money was already sent and closes the request.
 */
@Service
public class RefundService {
    private static final Logger LOG = LoggerFactory.getLogger(RefundService.class);
    private static final int REASON_MAX = 500;

    private final RefundLedger ledger;
    private final RefundMailer mailer;

    public RefundService(RefundLedger ledger, RefundMailer mailer) {
        this.ledger = ledger;
        this.mailer = mailer;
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
        RefundBanks.require(request.payout());
    }

    public RefundView approve(Actor actor, long refundId) {
        requireAdmin(actor);
        var settled = ledger.settle(refundId, actor.accountId());
        try {
            return withMailNotice(settled.view(), mailer.notify(settled.view(), settled.destination()));
        } catch (RuntimeException ex) {
            LOG.warn("Refund {} was settled but the email step failed: {}", refundId, ex.toString());
            return settled.view().withNotice("Đã duyệt hoàn tiền nhưng chưa gửi được email cho khách.");
        }
    }

    public Pickup pickup(Actor actor, long orderId) {
        if (actor != null && "admin".equals(actor.role())) return ledger.pickup(orderId, null);
        if (actor != null && "staff".equals(actor.role())) {
            if (actor.staffBranchId() == null) {
                throw new AccessDeniedException("Nhân viên chưa được phân công chi nhánh.");
            }
            return ledger.pickup(orderId, null, actor.staffBranchId());
        }
        requireCustomer(actor);
        return ledger.pickup(orderId, actor.accountId());
    }

    public PageView<RefundView> listBranch(Actor actor, long branchId, PageQuery page) {
        requireBranchOperator(actor, branchId);
        return ledger.listBranch(branchId, page);
    }

    public RefundView confirmCash(Actor actor, long branchId, long refundId) {
        requireBranchOperator(actor, branchId);
        var view = ledger.confirmCash(refundId, branchId, actor.accountId());
        try {
            return withMailNotice(view, mailer.notifyCash(view));
        } catch (RuntimeException ex) {
            LOG.warn("Cash refund {} was confirmed but the email step failed: {}", refundId, ex.toString());
            return view.withNotice("Đã xác nhận hoàn tiền nhưng chưa gửi được email cho khách.");
        }
    }

    public RefundView rejectCash(Actor actor, long branchId, long refundId, RefundResultRequest request) {
        requireBranchOperator(actor, branchId);
        String reason = request == null ? null : request.evidenceRef();
        if (reason == null || reason.isBlank() || reason.length() > 500) {
            throw ContractException.validation("Cần nêu lý do từ chối cho khách, tối đa 500 ký tự.");
        }
        return ledger.rejectCashAtBranch(refundId, branchId, reason.strip(), actor.accountId());
    }

    private RefundView withMailNotice(RefundView view, String notice) {
        return notice == null ? view : view.withNotice(notice);
    }

    public Payout recipient(Actor actor, long id) {
        requireAdmin(actor);
        return ledger.recipient(id);
    }

    public RefundView choose(Actor actor, long orderId, long id, Payout payout) {
        requireCustomer(actor);
        RefundBanks.require(payout);
        return ledger.choose(orderId, id, actor.accountId(), payout);
    }

    public RefundView convert(Actor actor, long id, ManualConversion request) {
        requireAdmin(actor);
        throw ContractException.stateConflict("Hoàn tiền chuyển khoản thủ công, không chuyển từ cổng thanh toán.");
    }

    public RefundView recordResult(Actor actor, long refundId, RefundResultRequest request) {
        requireAdmin(actor);
        throw ContractException.stateConflict("Duyệt yêu cầu là đã chuyển khoản. Không hoàn qua cổng và không ghi phiếu chi riêng.");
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

    private static void requireBranchOperator(Actor actor, long branchId) {
        if (actor != null && "admin".equals(actor.role())) return;
        if (actor != null && "staff".equals(actor.role()) && Long.valueOf(branchId).equals(actor.staffBranchId())) return;
        throw new AccessDeniedException("Chỉ nhân viên của chi nhánh hoặc Admin được xác nhận hoàn tiền mặt.");
    }
}
