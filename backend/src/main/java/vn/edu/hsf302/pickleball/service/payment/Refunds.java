package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.booking.port.RefundPort;
import vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort;

@Service
@Transactional
public class Refunds implements RefundPort {
    private final JdbcTemplate sql;
    private final VoucherPaymentPort vouchers;

    public Refunds(JdbcTemplate sql, VoucherPaymentPort vouchers) {
        this.sql = sql;
        this.vouchers = vouchers;
    }

    public record Refund(String id, String orderId, BigDecimal amount, String status, String reason) {}

    @Override
    public void requestRefund(long bookingId, BigDecimal amount, String reason) {
        // Use the verified receipt as the ceiling, including any discount and attached services.
        int created = sql.update("""
                INSERT dbo.financial_transaction (context_order_id, original_collection_id, flow_kind,
                    requested_refund_amount, currency, verification_status, reconciliation_status,
                    evidence_reference, recorded_at)
                SELECT o.order_id, r.financial_transaction_id, 'refund', r.amount_observed, r.currency,
                    'unverified', 'not_required', LEFT(?, 500), SYSUTCDATETIME()
                FROM dbo.orders o WITH (UPDLOCK,HOLDLOCK)
                JOIN dbo.order_collection c ON c.order_id = o.order_id
                JOIN dbo.financial_transaction r ON r.financial_transaction_id = c.financial_transaction_id
                WHERE o.booking_id = ? AND o.order_kind = 'principal' AND r.verification_status = 'verified'
                  AND r.amount_observed > 0 AND NOT EXISTS (
                    SELECT 1 FROM dbo.financial_transaction f WHERE f.original_collection_id = r.financial_transaction_id
                    AND f.verification_status <> 'rejected')
                """, reason, bookingId);
        if (created == 0) throw ContractException.stateConflict(
                "Cần Admin đối chiếu khoản thu gốc và các lần hoàn trước khi hủy.");
    }

    private static void admin(Actor actor) {
        if (!"admin".equals(actor.role())) throw ContractException.forbidden("Chỉ Admin xử lý hoàn tiền.");
    }

    public List<Refund> list(Actor actor) {
        admin(actor);
        return sql.query("""
                SELECT financial_transaction_id, context_order_id, requested_refund_amount,
                    CASE WHEN reconciliation_status = 'pending' THEN 'Cần đối soát'
                         WHEN completed_at IS NOT NULL THEN 'Đã hoàn'
                         WHEN approved_at IS NOT NULL THEN 'Đã duyệt, chờ chứng từ'
                         ELSE 'Chờ duyệt' END, evidence_reference
                FROM dbo.financial_transaction WHERE flow_kind = 'refund'
                ORDER BY recorded_at DESC, financial_transaction_id DESC
                """, (r,i) -> new Refund(r.getString(1), r.getString(2), r.getBigDecimal(3), r.getString(4), r.getString(5)));
    }

    public void referPartial(Actor actor, long refund, BigDecimal proposed) {
        admin(actor);
        if (proposed == null || proposed.signum() <= 0 || proposed.stripTrailingZeros().scale() > 0) {
            throw ContractException.validation("Nhập số tiền hoàn một phần theo đồng.");
        }
        int changed = sql.update("""
                UPDATE dbo.financial_transaction SET requested_refund_amount = ?, reconciliation_status = 'pending'
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND approved_at IS NULL
                  AND verification_status = 'unverified' AND reconciliation_status = 'not_required'
                  AND requested_refund_amount > ?
                """, proposed, refund, proposed);
        if (changed != 1) throw ContractException.stateConflict("Kiểm tra lại số tiền và trạng thái yêu cầu.");
    }

    public void approve(Actor actor, long refund) {
        admin(actor);
        int changed = sql.update("""
                UPDATE f SET approved_at = SYSUTCDATETIME(), approved_by_account_id = ?,
                    reconciliation_status = CASE WHEN f.requested_refund_amount < r.amount_observed
                        THEN 'pending' ELSE 'not_required' END
                FROM dbo.financial_transaction f JOIN dbo.financial_transaction r WITH (UPDLOCK,HOLDLOCK)
                    ON r.financial_transaction_id = f.original_collection_id
                WHERE f.financial_transaction_id = ? AND f.flow_kind = 'refund' AND f.approved_at IS NULL
                  AND f.verification_status = 'unverified' AND f.reconciliation_status = 'not_required'
                  AND r.verification_status = 'verified'
                  AND f.requested_refund_amount <= r.amount_observed - COALESCE((
                    SELECT SUM(other.requested_refund_amount) FROM dbo.financial_transaction other
                    WHERE other.original_collection_id = r.financial_transaction_id AND other.approved_at IS NOT NULL
                      AND other.verification_status <> 'rejected'),0)
                """, actor.accountId(), refund);
        if (changed != 1) throw ContractException.stateConflict("Kiểm tra lại trạng thái và hạn mức hoàn.");
    }

    /** The provider or an independent reconciliation process must have verified the payout first. */
    public void record(Actor actor, long refund, String evidence) {
        admin(actor);
        if (evidence == null || evidence.isBlank()) throw ContractException.validation("Thiếu mã chứng từ.");
        int partial = sql.update("""
                UPDATE f SET reconciliation_status = 'pending'
                FROM dbo.financial_transaction f JOIN dbo.financial_transaction r
                  ON r.financial_transaction_id = f.original_collection_id
                WHERE f.financial_transaction_id = ? AND f.flow_kind = 'refund' AND f.completed_at IS NULL
                  AND f.approved_at IS NOT NULL AND f.verification_status = 'verified' AND f.evidence_reference = ?
                  AND f.amount_observed > 0 AND f.amount_observed < r.amount_observed
                """, refund, evidence.strip());
        if (partial == 1) return;
        var orders = sql.queryForList("""
                SELECT c.order_id FROM dbo.financial_transaction f WITH (UPDLOCK,HOLDLOCK)
                JOIN dbo.order_collection c ON c.financial_transaction_id = f.original_collection_id
                JOIN dbo.financial_transaction r ON r.financial_transaction_id = c.financial_transaction_id
                WHERE f.financial_transaction_id = ? AND f.flow_kind = 'refund' AND f.completed_at IS NULL
                AND f.approved_at IS NOT NULL AND f.verification_status = 'verified' AND f.evidence_reference = ?
                AND f.amount_observed = f.requested_refund_amount AND f.currency = r.currency
                AND f.amount_observed = r.amount_observed
                """, Long.class, refund, evidence.strip());
        if (orders.isEmpty()) throw ContractException.stateConflict("Chưa có chứng từ hoàn đủ đã xác minh độc lập.");
        long order = orders.getFirst();
        var award = sql.query("""
                SELECT customer_account_id, point_delta FROM dbo.point_transaction
                WHERE source_order_id = ? AND point_kind = 'award'
                """, (r,i) -> new Award(r.getLong(1), r.getInt(2)), order);
        boolean pending = false;
        if (!award.isEmpty()) {
            var points = award.getFirst();
            sql.queryForObject("SELECT account_id FROM dbo.account WITH (UPDLOCK,HOLDLOCK) WHERE account_id = ?",
                    Long.class, points.customer());
            long balance = sql.queryForObject("""
                    SELECT SUM(CAST(point_delta AS bigint)) FROM dbo.point_transaction WHERE customer_account_id = ?
                    """, Long.class, points.customer());
            pending = balance < points.amount();
            if (!pending) sql.update("""
                    INSERT dbo.point_transaction (customer_account_id, source_refund_id, point_kind, point_delta, recorded_at)
                    VALUES (?, ?, 'refund_adjustment', ?, SYSUTCDATETIME())
                    """, points.customer(), refund, -points.amount());
        }
        sql.update("""
                UPDATE dbo.financial_transaction SET completed_at = SYSUTCDATETIME(), reconciliation_status = ?
                WHERE financial_transaction_id = ?
                """, pending ? "pending" : "reconciled", refund);
        vouchers.restoreEligible(order, refund);
    }

    private record Award(long customer, int amount) {}
}
