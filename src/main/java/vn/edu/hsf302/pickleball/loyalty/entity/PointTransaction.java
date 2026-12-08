package vn.edu.hsf302.pickleball.loyalty.entity;
import jakarta.persistence.*;
import lombok.*;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.PointKind;

import java.time.Instant;

@Entity
@Table(name = "point_transaction")
@Getter @Setter @NoArgsConstructor
public class PointTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "point_transaction_id")
    private Long id;

    @Column(name = "customer_account_id", nullable = false)
    private Long customerAccountId;

    @Column(name = "source_order_id")
    private Long sourceOrderId;               // dùng cho AWARD

    @Column(name = "source_refund_id")
    private Long sourceRefundId;              // dùng cho REFUND_ADJUSTMENT

    @Enumerated(EnumType.STRING)
    @Column(name = "point_kind", nullable = false, length = 32)
    private PointKind pointKind;

    @Column(name = "point_delta", nullable = false)
    private Integer pointDelta;               // có dấu: cộng dương, trừ âm

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;
}
