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

/** Append-only audit row of dbo.booking_history. Never updated or deleted. */
@Entity
@Immutable
@Table(name = "booking_history")
public class BookingHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "booking_history_id")
    private Long id;

    @Column(name = "booking_id", nullable = false)
    private long bookingId;

    @Column(name = "actor_account_id")
    private Long actorAccountId;

    @Column(name = "event_kind", nullable = false, length = 32)
    private String eventKind;

    @Column(name = "happened_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant happenedAt;

    @Column(name = "status_before", length = 32)
    private String statusBefore;

    @Column(name = "status_after", length = 32)
    private String statusAfter;

    @Column(name = "starts_before")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant startsBefore;

    @Column(name = "ends_before")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant endsBefore;

    @Column(name = "starts_after")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant startsAfter;

    @Column(name = "ends_after")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant endsAfter;

    @Column(name = "price_before", precision = 19, scale = 4)
    private BigDecimal priceBefore;

    @Column(name = "price_after", precision = 19, scale = 4)
    private BigDecimal priceAfter;

    @Column(name = "reason", length = 1000, columnDefinition = "nvarchar(1000)")
    private String reason;

    protected BookingHistory() {}

    public BookingHistory(long bookingId, Long actorAccountId, String eventKind, LocalDateTime happenedAt,
                          BookingStatus before, BookingStatus after, String reason) {
        this.bookingId = bookingId;
        this.actorAccountId = actorAccountId;
        this.eventKind = eventKind;
        this.happenedAt = Utc.in(happenedAt);
        this.statusBefore = before == null ? null : before.code();
        this.statusAfter = after == null ? null : after.code();
        this.reason = reason;
    }

    public BookingHistory interval(LocalDateTime startsBefore, LocalDateTime endsBefore,
                                   LocalDateTime startsAfter, LocalDateTime endsAfter) {
        this.startsBefore = Utc.in(startsBefore);
        this.endsBefore = Utc.in(endsBefore);
        this.startsAfter = Utc.in(startsAfter);
        this.endsAfter = Utc.in(endsAfter);
        return this;
    }

    public BookingHistory price(BigDecimal before, BigDecimal after) {
        this.priceBefore = before;
        this.priceAfter = after;
        return this;
    }

    public Long getId() { return id; }
    public long getBookingId() { return bookingId; }
    public Long getActorAccountId() { return actorAccountId; }
    public String getEventKind() { return eventKind; }
    public LocalDateTime getHappenedAt() { return Utc.out(happenedAt); }
    public String getStatusBefore() { return statusBefore; }
    public String getStatusAfter() { return statusAfter; }
    public LocalDateTime getStartsBefore() { return Utc.out(startsBefore); }
    public LocalDateTime getEndsBefore() { return Utc.out(endsBefore); }
    public LocalDateTime getStartsAfter() { return Utc.out(startsAfter); }
    public LocalDateTime getEndsAfter() { return Utc.out(endsAfter); }
    public BigDecimal getPriceBefore() { return priceBefore; }
    public BigDecimal getPriceAfter() { return priceAfter; }
    public String getReason() { return reason; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof BookingHistory row && id != null && id.equals(row.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
