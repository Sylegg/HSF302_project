package vn.edu.hsf302.pickleball.entity.loyalty;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Row of dbo.voucher. The table has no status column: availability is derived from expires_at and the effective
 * voucher_usage row. (customer_account_id, redemption_request_id) is the redemption idempotency key (UQ_voucher_42).
 */
@Entity
@Table(name = "voucher")
public class Voucher {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_id")
    private Long id;

    @Column(name = "customer_account_id", nullable = false)
    private long customerAccountId;

    @Column(name = "voucher_offer_id", nullable = false)
    private long voucherOfferId;

    @Column(name = "redemption_point_transaction_id", nullable = false)
    private long redemptionPointTransactionId;

    @Column(name = "redemption_request_id", nullable = false, columnDefinition = "uniqueidentifier")
    private String redemptionRequestId;

    @Column(name = "issued_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant issuedAt;

    @Column(name = "expires_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant expiresAt;

    @Column(name = "discount_snapshot", nullable = false, precision = 19, scale = 4)
    private BigDecimal discountSnapshot;

    protected Voucher() {}

    public Voucher(long customerAccountId, long voucherOfferId, long redemptionPointTransactionId,
                   UUID redemptionRequestId, Instant issuedAt, Instant expiresAt, BigDecimal discountSnapshot) {
        if (!issuedAt.isBefore(expiresAt)) throw new IllegalArgumentException("Voucher must expire after issue");
        this.customerAccountId = customerAccountId;
        this.voucherOfferId = voucherOfferId;
        this.redemptionPointTransactionId = redemptionPointTransactionId;
        this.redemptionRequestId = redemptionRequestId.toString();
        this.issuedAt = issuedAt;
        this.expiresAt = expiresAt;
        this.discountSnapshot = discountSnapshot;
    }

    public boolean isExpired(Instant now) { return !expiresAt.isAfter(now); }

    public Long getId() { return id; }
    public long getCustomerAccountId() { return customerAccountId; }
    public long getVoucherOfferId() { return voucherOfferId; }
    public long getRedemptionPointTransactionId() { return redemptionPointTransactionId; }
    public UUID getRedemptionRequestId() { return UUID.fromString(redemptionRequestId); }
    public Instant getIssuedAt() { return issuedAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public BigDecimal getDiscountSnapshot() { return discountSnapshot; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof Voucher voucher && id != null && id.equals(voucher.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
