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
 * Row of dbo.voucher_usage. One row per application of a voucher to an Order: held then used or released, and a
 * used row may be restored by a completed full refund. A later application creates a new row.
 */
@Entity
@Table(name = "voucher_usage")
public class VoucherUsage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_usage_id")
    private Long id;

    @Column(name = "voucher_id", nullable = false)
    private long voucherId;

    @Column(name = "order_id", nullable = false)
    private long orderId;

    @Column(name = "restored_from_refund_id")
    private Long restoredFromRefundId;

    @Convert(converter = UsageStatus.Converter.class)
    @Column(name = "usage_status", nullable = false, length = 32)
    private UsageStatus status;

    @Column(name = "held_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant heldAt;

    @Column(name = "used_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant usedAt;

    @Column(name = "released_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant releasedAt;

    @Column(name = "restored_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant restoredAt;

    protected VoucherUsage() {}

    public VoucherUsage(long voucherId, long orderId, Instant heldAt) {
        this.voucherId = voucherId;
        this.orderId = orderId;
        this.status = UsageStatus.HELD;
        this.heldAt = heldAt;
    }

    public void consume(Instant now) {
        require(UsageStatus.HELD, "consume");
        status = UsageStatus.USED;
        usedAt = now;
    }

    public void release(Instant now) {
        require(UsageStatus.HELD, "release");
        status = UsageStatus.RELEASED;
        releasedAt = now;
    }

    public void restore(long refundId, Instant now) {
        require(UsageStatus.USED, "restore");
        status = UsageStatus.RESTORED;
        restoredFromRefundId = refundId;
        restoredAt = now;
    }

    private void require(UsageStatus expected, String action) {
        if (status != expected) {
            throw new IllegalStateException("Cannot " + action + " a voucher usage in status " + status.code());
        }
    }

    public Long getId() { return id; }
    public long getVoucherId() { return voucherId; }
    public long getOrderId() { return orderId; }
    public Long getRestoredFromRefundId() { return restoredFromRefundId; }
    public UsageStatus getStatus() { return status; }
    public Instant getHeldAt() { return heldAt; }
    public Instant getUsedAt() { return usedAt; }
    public Instant getReleasedAt() { return releasedAt; }
    public Instant getRestoredAt() { return restoredAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof VoucherUsage usage && id != null && id.equals(usage.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
