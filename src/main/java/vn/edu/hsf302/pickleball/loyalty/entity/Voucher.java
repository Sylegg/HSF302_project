package vn.edu.hsf302.pickleball.loyalty.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
@Entity
@Table(name = "voucher",
        uniqueConstraints = {
                @UniqueConstraint(columnNames = "redemption_point_transaction_id"),
                @UniqueConstraint(columnNames = {"customer_account_id", "redemption_request_id"})
        })
@Getter @Setter @NoArgsConstructor
public class Voucher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_id")
    private Long id;

    @Column(name = "customer_account_id", nullable = false)
    private Long customerAccountId;

    @Column(name = "voucher_offer_id", nullable = false)
    private Long voucherOfferId;

    @Column(name = "redemption_point_transaction_id", nullable = false)
    private Long redemptionPointTransactionId;

    @Column(name = "redemption_request_id", nullable = false)
    private UUID redemptionRequestId;         // import java.util.UUID

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;                // issuedAt + 30 ngày

    @Column(name = "discount_snapshot", nullable = false, precision = 19, scale = 4)
    private BigDecimal discountSnapshot;
}
