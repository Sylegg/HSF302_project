package vn.edu.hsf302.pickleball.entity.loyalty;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.Objects;

/**
 * Row of dbo.voucher_offer. Editing an offer never changes vouchers already issued (they keep discount_snapshot),
 * and an offer referenced by vouchers is deactivated instead of deleted.
 */
@Entity
@Table(name = "voucher_offer")
public class VoucherOffer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "voucher_offer_id")
    private Long id;

    @Column(name = "title", nullable = false, length = 160, columnDefinition = "nvarchar(160)")
    private String title;

    @Column(name = "points_required", nullable = false)
    private int pointsRequired;

    @Column(name = "discount_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal discountAmount;

    @Column(name = "min_order_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal minOrderAmount;

    @Convert(converter = OfferStatus.Converter.class)
    @Column(name = "offer_status", nullable = false, length = 32)
    private OfferStatus status;

    protected VoucherOffer() {}

    public VoucherOffer(String title, int pointsRequired, BigDecimal discountAmount, BigDecimal minOrderAmount,
                        boolean active) {
        configure(title, pointsRequired, discountAmount, minOrderAmount, active);
    }

    public void configure(String title, int pointsRequired, BigDecimal discountAmount, BigDecimal minOrderAmount,
                          boolean active) {
        if (pointsRequired <= 0 || discountAmount.signum() < 0 || minOrderAmount.signum() < 0) {
            throw new IllegalArgumentException("Voucher offer values violate CK_voucher_offer_values");
        }
        this.title = title;
        this.pointsRequired = pointsRequired;
        this.discountAmount = discountAmount;
        this.minOrderAmount = minOrderAmount;
        this.status = active ? OfferStatus.ACTIVE : OfferStatus.INACTIVE;
    }

    public boolean isActive() { return status == OfferStatus.ACTIVE; }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public int getPointsRequired() { return pointsRequired; }
    public BigDecimal getDiscountAmount() { return discountAmount; }
    public BigDecimal getMinOrderAmount() { return minOrderAmount; }
    public OfferStatus getStatus() { return status; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof VoucherOffer offer && id != null && id.equals(offer.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
