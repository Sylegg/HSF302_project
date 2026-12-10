package vn.edu.hsf302.pickleball.entity.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Row of dbo.payment_attempt. (order_id, request_reference) is the idempotency key (UQ_payment_attempt_08). */
@Entity
@Table(name = "payment_attempt")
public class PaymentAttempt {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_attempt_id")
    private Long id;

    @Column(name = "order_id", nullable = false)
    private long orderId;

    @Convert(converter = PaymentChannel.Converter.class)
    @Column(name = "channel", nullable = false, length = 32)
    private PaymentChannel channel;

    @Column(name = "requested_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal requestedAmount;

    @Column(name = "request_reference", nullable = false, length = 200, columnDefinition = "nvarchar(200)")
    private String requestReference;

    @Column(name = "provider_attempt_reference", length = 200, columnDefinition = "nvarchar(200)")
    private String providerAttemptReference;

    @Convert(converter = AttemptStatus.Converter.class)
    @Column(name = "attempt_status", nullable = false, length = 32)
    private AttemptStatus status;

    @Column(name = "requested_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant requestedAt;

    @Column(name = "resolved_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant resolvedAt;

    protected PaymentAttempt() {}

    public Long getId() { return id; }
    public long getOrderId() { return orderId; }
    public PaymentChannel getChannel() { return channel; }
    public BigDecimal getRequestedAmount() { return requestedAmount; }
    public String getRequestReference() { return requestReference; }
    public String getProviderAttemptReference() { return providerAttemptReference; }
    public AttemptStatus getStatus() { return status; }
    public Instant getRequestedAt() { return requestedAt; }
    public Instant getResolvedAt() { return resolvedAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof PaymentAttempt attempt && id != null && id.equals(attempt.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
