package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.Objects;

/** Weekly recurring request (dbo.recurring_series). Dates are venue-local. */
@Entity
@Table(name = "recurring_series")
public class RecurringSeries {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "series_id")
    private Long id;

    @Column(name = "branch_id", nullable = false)
    private long branchId;

    @Column(name = "court_type_id", nullable = false)
    private long courtTypeId;

    @Column(name = "requested_by_account_id")
    private Long requestedByAccountId;

    @Column(name = "period_start", nullable = false)
    private LocalDate periodStart;

    @Column(name = "period_end", nullable = false)
    private LocalDate periodEnd;

    @Column(name = "court_quantity", nullable = false)
    private int courtQuantity;

    @Convert(converter = SeriesStatus.Converter.class)
    @Column(name = "series_status", nullable = false, length = 32)
    private SeriesStatus status;

    protected RecurringSeries() {}

    public RecurringSeries(long branchId, long courtTypeId, Long requestedByAccountId,
                           LocalDate periodStart, LocalDate periodEnd, int courtQuantity) {
        this.branchId = branchId;
        this.courtTypeId = courtTypeId;
        this.requestedByAccountId = requestedByAccountId;
        this.periodStart = periodStart;
        this.periodEnd = periodEnd;
        this.courtQuantity = courtQuantity;
        this.status = SeriesStatus.CONFIRMED;
    }

    public void cancel() { this.status = SeriesStatus.CANCELLED; }
    public void complete() { this.status = SeriesStatus.COMPLETED; }

    public Long getId() { return id; }
    public long getBranchId() { return branchId; }
    public long getCourtTypeId() { return courtTypeId; }
    public Long getRequestedByAccountId() { return requestedByAccountId; }
    public LocalDate getPeriodStart() { return periodStart; }
    public LocalDate getPeriodEnd() { return periodEnd; }
    public int getCourtQuantity() { return courtQuantity; }
    public SeriesStatus getStatus() { return status; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof RecurringSeries row && id != null && id.equals(row.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
