package vn.edu.hsf302.pickleball.payment.entity;

// import jakarta.persistence.*, lombok.*, java.math.BigDecimal, java.time.Instant, cộng vn.edu.hsf302.pickleball.entity.enums.*
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.Instant;

import org.hibernate.annotations.Nationalized;
import vn.edu.hsf302.pickleball.payment.entity.enums.*;

@Entity
@Table(name = "payment_attempt",
        uniqueConstraints = @UniqueConstraint(columnNames = {"order_id", "request_reference"}))
@Getter @Setter @NoArgsConstructor
public class PaymentAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_attempt_id")
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "channel", nullable = false, length = 32)
    private PaymentChannel channel;

    @Column(name = "requested_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal requestedAmount;

    @Column(name = "request_reference", nullable = false, length = 200)
    @Nationalized
    private String requestReference;          // khóa idempotency do client gửi

    @Column(name = "provider_attempt_reference", length = 200)
    @Nationalized
    private String providerAttemptReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "attempt_status", nullable = false, length = 32)
    private AttemptStatus status;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;
}