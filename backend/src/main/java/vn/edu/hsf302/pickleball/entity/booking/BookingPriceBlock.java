package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.Objects;
import org.hibernate.annotations.Immutable;

/**
 * Price snapshot of one 30-minute block. Blocks with {@code historyId == null} are the original quote;
 * a reschedule writes a new set tied to its booking_history row. The history must belong to the same
 * Booking (checked by the service, not by a foreign key).
 */
@Entity
@Immutable
@Table(name = "booking_price_block")
public class BookingPriceBlock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "booking_price_block_id")
    private Long id;

    @Column(name = "booking_id", nullable = false)
    private long bookingId;

    @Column(name = "pricing_rule_id")
    private Long pricingRuleId;

    @Column(name = "history_id")
    private Long historyId;

    @Column(name = "block_starts_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant blockStartsAt;

    @Column(name = "court_quantity", nullable = false)
    private int courtQuantity;

    @Column(name = "block_unit_price", nullable = false, precision = 19, scale = 4)
    private BigDecimal blockUnitPrice;

    @Column(name = "block_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal blockAmount;

    protected BookingPriceBlock() {}

    public BookingPriceBlock(long bookingId, Long pricingRuleId, Long historyId, LocalDateTime blockStartsAtUtc,
                             int courtQuantity, BigDecimal unitPrice, BigDecimal amount) {
        this.bookingId = bookingId;
        this.pricingRuleId = pricingRuleId;
        this.historyId = historyId;
        this.blockStartsAt = Utc.in(blockStartsAtUtc);
        this.courtQuantity = courtQuantity;
        this.blockUnitPrice = unitPrice;
        this.blockAmount = amount;
    }

    public Long getId() { return id; }
    public long getBookingId() { return bookingId; }
    public Long getPricingRuleId() { return pricingRuleId; }
    public Long getHistoryId() { return historyId; }
    public LocalDateTime getBlockStartsAt() { return Utc.out(blockStartsAt); }
    public int getCourtQuantity() { return courtQuantity; }
    public BigDecimal getBlockUnitPrice() { return blockUnitPrice; }
    public BigDecimal getBlockAmount() { return blockAmount; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof BookingPriceBlock row && id != null && id.equals(row.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
