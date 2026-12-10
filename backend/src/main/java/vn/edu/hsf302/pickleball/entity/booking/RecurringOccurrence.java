package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Objects;

/**
 * One generated session of a slot. Its identity (slot + original date + original times) is fixed, so a
 * cancelled or moved session is never generated again (UQ_recurring_occurrence_05).
 */
@Entity
@Table(name = "recurring_occurrence")
public class RecurringOccurrence {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "occurrence_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private RecurringSlot slot;

    @Column(name = "original_play_date", nullable = false)
    private LocalDate originalPlayDate;

    @Column(name = "original_starts_at", nullable = false, columnDefinition = "time(0)")
    private LocalTime originalStartsAt;

    @Column(name = "original_ends_at", nullable = false, columnDefinition = "time(0)")
    private LocalTime originalEndsAt;

    @Convert(converter = OccurrenceStatus.Converter.class)
    @Column(name = "occurrence_status", nullable = false, length = 32)
    private OccurrenceStatus status;

    protected RecurringOccurrence() {}

    public RecurringOccurrence(RecurringSlot slot, LocalDate date, LocalTime startsAt, LocalTime endsAt,
                               OccurrenceStatus status) {
        this.slot = slot;
        this.originalPlayDate = date;
        this.originalStartsAt = startsAt;
        this.originalEndsAt = endsAt;
        this.status = status;
    }

    public void cancel() { this.status = OccurrenceStatus.CANCELLED; }
    public void complete() { this.status = OccurrenceStatus.COMPLETED; }

    public Long getId() { return id; }
    public RecurringSlot getSlot() { return slot; }
    public LocalDate getOriginalPlayDate() { return originalPlayDate; }
    public LocalTime getOriginalStartsAt() { return originalStartsAt; }
    public LocalTime getOriginalEndsAt() { return originalEndsAt; }
    public OccurrenceStatus getStatus() { return status; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof RecurringOccurrence row && id != null && id.equals(row.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
