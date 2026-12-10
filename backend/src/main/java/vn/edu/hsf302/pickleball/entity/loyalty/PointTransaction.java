package vn.edu.hsf302.pickleball.entity.loyalty;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Row of dbo.point_transaction, an append-only ledger. The balance is SUM(point_delta) per customer; there is no
 * stored balance column. Factories enforce CK_point_transaction_kind_source.
 */
@Entity
@Table(name = "point_transaction")
public class PointTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "point_transaction_id")
    private Long id;

    @Column(name = "customer_account_id", nullable = false)
    private long customerAccountId;

    @Column(name = "source_order_id")
    private Long sourceOrderId;

    @Column(name = "source_refund_id")
    private Long sourceRefundId;

    @Convert(converter = PointKind.Converter.class)
    @Column(name = "point_kind", nullable = false, length = 32)
    private PointKind kind;

    @Column(name = "point_delta", nullable = false)
    private int pointDelta;

    @Column(name = "recorded_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant recordedAt;

    protected PointTransaction() {}

    private PointTransaction(long customerAccountId, Long sourceOrderId, Long sourceRefundId, PointKind kind,
                             int pointDelta, Instant recordedAt) {
        this.customerAccountId = customerAccountId;
        this.sourceOrderId = sourceOrderId;
        this.sourceRefundId = sourceRefundId;
        this.kind = kind;
        this.pointDelta = pointDelta;
        this.recordedAt = recordedAt;
    }

    /** Points spent to issue a voucher; the voucher row links back through redemption_point_transaction_id. */
    public static PointTransaction redemption(long customerAccountId, int pointsSpent, Instant recordedAt) {
        if (pointsSpent <= 0) throw new IllegalArgumentException("Redemption must spend a positive number of points");
        return new PointTransaction(customerAccountId, null, null, PointKind.REDEMPTION, -pointsSpent, recordedAt);
    }

    public Long getId() { return id; }
    public long getCustomerAccountId() { return customerAccountId; }
    public Long getSourceOrderId() { return sourceOrderId; }
    public Long getSourceRefundId() { return sourceRefundId; }
    public PointKind getKind() { return kind; }
    public int getPointDelta() { return pointDelta; }
    public Instant getRecordedAt() { return recordedAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof PointTransaction entry && id != null && id.equals(entry.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
