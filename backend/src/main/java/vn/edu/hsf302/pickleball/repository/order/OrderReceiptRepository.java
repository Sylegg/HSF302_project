package vn.edu.hsf302.pickleball.repository.order;

import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import vn.edu.hsf302.pickleball.dto.order.OrderApi.OrderCollectionView;

@Repository
public class OrderReceiptRepository {
    private final JdbcTemplate sql;

    public OrderReceiptRepository(JdbcTemplate sql) {
        this.sql = sql;
    }

    public Optional<OrderCollectionView> findVerifiedCollection(long orderId) {
        return sql.query("""
                SELECT receipt.financial_transaction_id, receipt.amount_observed, receipt.currency,
                       receipt.recorded_at,
                       CASE
                         WHEN receipt.provider_scope = 'zalopay' THEN 'zalopay'
                         WHEN receipt.provider_scope = 'vnpay' THEN 'vnpay'
                         ELSE attempt.channel
                       END AS channel,
                       COALESCE((SELECT SUM(refund.amount_observed)
                           FROM dbo.financial_transaction refund
                           WHERE refund.original_collection_id = receipt.financial_transaction_id
                             AND refund.flow_kind = 'refund' AND refund.verification_status = 'verified'
                             AND refund.completed_at IS NOT NULL AND refund.currency = receipt.currency), 0) AS refunded
                FROM dbo.order_collection collection
                JOIN dbo.financial_transaction receipt
                  ON receipt.financial_transaction_id = collection.financial_transaction_id
                LEFT JOIN dbo.payment_attempt attempt
                  ON attempt.payment_attempt_id = receipt.payment_attempt_id AND attempt.order_id = collection.order_id
                WHERE collection.order_id = ? AND receipt.flow_kind = 'receipt'
                  AND receipt.verification_status = 'verified' AND receipt.amount_observed > 0
                """, (row, index) -> new OrderCollectionView(
                row.getString("financial_transaction_id"), row.getBigDecimal("amount_observed"),
                row.getString("currency").trim(), row.getObject("recorded_at", LocalDateTime.class),
                row.getString("channel"), row.getBigDecimal("refunded")), orderId).stream().findFirst();
    }
}
