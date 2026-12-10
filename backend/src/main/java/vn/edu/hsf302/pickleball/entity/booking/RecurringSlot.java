package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalTime;
import java.util.Objects;

/** One weekly time slot of a series (ISO weekday 1 = Monday .. 7 = Sunday, venue-local time). */
@Entity
@Table(name = "recurring_slot")
public class RecurringSlot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "slot_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "series_id", nullable = false)
    private RecurringSeries series;

    @Column(name = "weekday", nullable = false, columnDefinition = "tinyint")
    private int weekday;

    @Column(name = "starts_at", nullable = false, columnDefinition = "time(0)")
    private LocalTime startsAt;

    @Column(name = "ends_at", nullable = false, columnDefinition = "time(0)")
    private LocalTime endsAt;

    protected RecurringSlot() {}

    public RecurringSlot(RecurringSeries series, int weekday, LocalTime startsAt, LocalTime endsAt) {
        this.series = series;
        this.weekday = weekday;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
    }

    public Long getId() { return id; }
    public RecurringSeries getSeries() { return series; }
    public int getWeekday() { return weekday; }
    public LocalTime getStartsAt() { return startsAt; }
    public LocalTime getEndsAt() { return endsAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof RecurringSlot row && id != null && id.equals(row.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
