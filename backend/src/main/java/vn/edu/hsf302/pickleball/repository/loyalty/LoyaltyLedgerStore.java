package vn.edu.hsf302.pickleball.repository.loyalty;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** JDBC reads and appends for point awards, refund adjustments and voucher holds. */
@Repository
public class LoyaltyLedgerStore {
    private final JdbcTemplate sql;

    public LoyaltyLedgerStore(JdbcTemplate sql) {
        this.sql = sql;
    }

    /** Verified receipt of an Order with the completed refunds against it, in the receipt currency. */
    public record AwardSource(long orderId, Long customerAccountId, String orderStatus, String currency,
                              BigDecimal collected, BigDecimal refunded) {
        public BigDecimal netPaid() { return collected.subtract(refunded); }
    }

    public Optional<AwardSource> awardSource(long orderId) {
        return sql.query("""
                SELECT o.order_id, o.customer_account_id, o.order_status, receipt.currency, receipt.amount_observed,
                       COALESCE((SELECT SUM(refund.amount_observed) FROM dbo.financial_transaction refund
                                 WHERE refund.original_collection_id = receipt.financial_transaction_id
                                   AND refund.flow_kind = 'refund' AND refund.completed_at IS NOT NULL
                                   AND refund.verification_status = 'verified'), 0) AS refunded
                FROM dbo.orders o
                JOIN dbo.order_collection collection ON collection.order_id = o.order_id
                JOIN dbo.financial_transaction receipt
                  ON receipt.financial_transaction_id = collection.financial_transaction_id
                WHERE o.order_id = ? AND receipt.flow_kind = 'receipt' AND receipt.verification_status = 'verified'
                """, (row, index) -> new AwardSource(row.getLong("order_id"),
                row.getObject("customer_account_id", Long.class), row.getString("order_status"),
                row.getString("currency").trim(), row.getBigDecimal("amount_observed"),
                row.getBigDecimal("refunded")), orderId).stream().findFirst();
    }

    public boolean awardExists(long orderId) {
        return !sql.queryForList("""
                SELECT TOP 1 point_transaction_id FROM dbo.point_transaction
                WHERE source_order_id = ? AND point_kind = 'award'
                """, Long.class, orderId).isEmpty();
    }

    /** Award minus the refund adjustments already linked to the Order; never below zero in practice. */
    public int netAwarded(long orderId) {
        Integer value = sql.queryForObject("""
                SELECT COALESCE(SUM(point_delta), 0) FROM dbo.point_transaction
                WHERE source_order_id = ? AND point_kind IN ('award', 'refund_adjustment')
                """, Integer.class, orderId);
        return value == null ? 0 : value;
    }

    public boolean adjustmentExists(long customerAccountId, long refundId) {
        return !sql.queryForList("""
                SELECT TOP 1 point_transaction_id FROM dbo.point_transaction
                WHERE customer_account_id = ? AND source_refund_id = ? AND point_kind = 'refund_adjustment'
                """, Long.class, customerAccountId, refundId).isEmpty();
    }

    public long balance(long customerAccountId) {
        Long value = sql.queryForObject("""
                SELECT COALESCE(SUM(CAST(point_delta AS BIGINT)), 0) FROM dbo.point_transaction
                WHERE customer_account_id = ?
                """, Long.class, customerAccountId);
        return value == null ? 0 : value;
    }

    public void insertAward(long customerAccountId, long orderId, int points) {
        sql.update("""
                INSERT dbo.point_transaction (customer_account_id, source_order_id, point_kind, point_delta, recorded_at)
                VALUES (?, ?, 'award', ?, CONVERT(datetime2(3), SYSUTCDATETIME()))
                """, customerAccountId, orderId, points);
    }

    public void insertRefundAdjustment(long customerAccountId, long orderId, long refundId, int deducted) {
        sql.update("""
                INSERT dbo.point_transaction (customer_account_id, source_order_id, source_refund_id, point_kind,
                                              point_delta, recorded_at)
                VALUES (?, ?, ?, 'refund_adjustment', ?, CONVERT(datetime2(3), SYSUTCDATETIME()))
                """, customerAccountId, orderId, refundId, -deducted);
    }

    /** Orders of a Booking (principal first) that finished service and may earn points. */
    public List<Long> completedOrdersOfBooking(long bookingId) {
        return sql.queryForList("""
                SELECT order_id FROM dbo.orders
                WHERE booking_id = ? AND order_status = 'completed'
                ORDER BY CASE WHEN order_kind = 'principal' THEN 0 ELSE 1 END, order_id
                """, Long.class, bookingId);
    }

    /** Completed customer Orders of the last days that were collected and have no award row yet. */
    public List<Long> unawardedCompletedOrders(int days, int limit) {
        return sql.queryForList("""
                SELECT TOP (?) o.order_id FROM dbo.orders o
                JOIN dbo.order_collection collection ON collection.order_id = o.order_id
                JOIN dbo.financial_transaction receipt
                  ON receipt.financial_transaction_id = collection.financial_transaction_id
                WHERE o.order_status = 'completed' AND o.customer_account_id IS NOT NULL
                  AND receipt.flow_kind = 'receipt' AND receipt.verification_status = 'verified'
                  AND receipt.amount_observed
                      - COALESCE((SELECT SUM(refund.amount_observed) FROM dbo.financial_transaction refund
                                  WHERE refund.original_collection_id = receipt.financial_transaction_id
                                    AND refund.flow_kind = 'refund' AND refund.completed_at IS NOT NULL
                                    AND refund.verification_status = 'verified'), 0) >= 10000
                  AND o.service_completed_at >= DATEADD(day, -?, SYSUTCDATETIME())
                  AND NOT EXISTS (SELECT 1 FROM dbo.point_transaction p
                                  WHERE p.source_order_id = o.order_id AND p.point_kind = 'award')
                ORDER BY o.service_completed_at DESC, o.order_id DESC
                """, Long.class, limit, days);
    }

    /** Orders that are no longer payable but still hold a voucher (cancelled or expired holds). */
    public List<Long> staleHeldVoucherOrders(int limit) {
        return sql.queryForList("""
                SELECT TOP (?) usage.order_id FROM dbo.voucher_usage usage
                JOIN dbo.orders o ON o.order_id = usage.order_id
                WHERE usage.usage_status = 'held' AND o.order_status = 'cancelled'
                ORDER BY usage.voucher_usage_id
                """, Long.class, limit);
    }
}
