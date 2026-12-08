package vn.edu.hsf302.pickleball.loyalty.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.UsageStatus;
import java.time.Instant;
@Entity
@Table(name = "voucher_usage")
@Getter @Setter @NoArgsConstructor
public class VoucherUsage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_usage_id")
    private Long id;

    @Column(name = "voucher_id", nullable = false)
    private Long voucherId;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "restored_from_refund_id")
    private Long restoredFromRefundId;

    @Enumerated(EnumType.STRING)
    @Column(name = "usage_status", nullable = false, length = 32)
    private UsageStatus usageStatus;

    @Column(name = "held_at")
    private Instant heldAt;

    @Column(name = "used_at")
    private Instant usedAt;

    @Column(name = "released_at")
    private Instant releasedAt;

    @Column(name = "restored_at")
    private Instant restoredAt;
}
