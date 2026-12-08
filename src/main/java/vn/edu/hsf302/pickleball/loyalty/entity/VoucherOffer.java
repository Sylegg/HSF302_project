package vn.edu.hsf302.pickleball.loyalty.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.OfferStatus;
import org.hibernate.annotations.Nationalized;
@Entity
@Table(name = "voucher_offer")
@Getter @Setter @NoArgsConstructor
public class VoucherOffer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_offer_id")
    private Long id;

    @Column(name = "title", nullable = false, length = 160)
    @Nationalized
    private String title;

    @Column(name = "points_required", nullable = false)
    private Integer pointsRequired;

    @Column(name = "discount_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal discountAmount;

    @Column(name = "min_order_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal minOrderAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "offer_status", nullable = false, length = 32)
    private OfferStatus offerStatus;
}
