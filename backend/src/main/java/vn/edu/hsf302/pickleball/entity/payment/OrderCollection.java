package vn.edu.hsf302.pickleball.entity.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Row of dbo.order_collection. The PK is order_id, so an Order has at most one credited receipt. */
@Entity
@Table(name = "order_collection")
public class OrderCollection {
    @Id
    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "financial_transaction_id", nullable = false)
    private long financialTransactionId;

    @Column(name = "credited_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant creditedAt;

    protected OrderCollection() {}

    public Long getOrderId() { return orderId; }
    public long getFinancialTransactionId() { return financialTransactionId; }
    public Instant getCreditedAt() { return creditedAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof OrderCollection collection && orderId != null && orderId.equals(collection.orderId));
    }

    @Override
    public int hashCode() { return Objects.hashCode(orderId); }
}
