package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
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

/**
 * Row of dbo.booking. All timestamps are UTC (DATETIME2(3)). Status changes go through the transition
 * methods so an invalid move raises {@link IllegalStateTransitionException} instead of being persisted.
 * Cross-module references (branch, court type, account) are plain IDs to keep the module independent.
 */
@Entity
@Table(name = "booking")
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "booking_id")
    private Long id;

    @Column(name = "branch_id", nullable = false)
    private long branchId;

    @Column(name = "court_type_id", nullable = false)
    private long courtTypeId;

    @Column(name = "occurrence_id")
    private Long occurrenceId;

    @Column(name = "customer_account_id")
    private Long customerAccountId;

    @Column(name = "created_by_account_id")
    private Long createdByAccountId;

    @Column(name = "walk_in_name", length = 160, columnDefinition = "nvarchar(160)")
    private String walkInName;

    @Column(name = "walk_in_phone", length = 32, columnDefinition = "nvarchar(32)")
    private String walkInPhone;

    @Convert(converter = SourceKind.Converter.class)
    @Column(name = "source_kind", nullable = false, length = 32)
    private SourceKind sourceKind;

    @Column(name = "requested_court_count", nullable = false)
    private int requestedCourtCount;

    @Column(name = "starts_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant endsAt;

    @Convert(converter = BookingStatus.Converter.class)
    @Column(name = "booking_status", nullable = false, length = 32)
    private BookingStatus status;

    @Convert(converter = CollectionMode.Converter.class)
    @Column(name = "collection_mode", nullable = false, length = 32)
    private CollectionMode collectionMode;

    @Column(name = "confirmed_total", precision = 19, scale = 4)
    private BigDecimal confirmedTotal;

    @Column(name = "confirmed_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant confirmedAt;

    @Column(name = "checked_in_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant checkedInAt;

    @Column(name = "checked_out_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant checkedOutAt;

    /** Written by BookingRequestGuard in the same transaction; read-only here. */
    @Column(name = "booking_request_id", insertable = false, updatable = false, columnDefinition = "uniqueidentifier")
    private String bookingRequestId;

    @Column(name = "booking_request_fingerprint", insertable = false, updatable = false, columnDefinition = "binary(32)")
    @JdbcTypeCode(SqlTypes.BINARY)
    private byte[] bookingRequestFingerprint;

    protected Booking() {}

    public Booking(long branchId, long courtTypeId, SourceKind sourceKind, CollectionMode collectionMode,
                   int courtCount, LocalDateTime startsAtUtc, LocalDateTime endsAtUtc, BookingStatus initial) {
        this.branchId = branchId;
        this.courtTypeId = courtTypeId;
        this.sourceKind = sourceKind;
        this.collectionMode = collectionMode;
        this.requestedCourtCount = courtCount;
        this.startsAt = Utc.in(startsAtUtc);
        this.endsAt = Utc.in(endsAtUtc);
        this.status = initial;
    }

    // ---- business rules -------------------------------------------------------------------------

    public boolean isHeld() { return status == BookingStatus.HELD; }

    public boolean isActive() { return status.active(); }

    /** Cancellable while still active and before play starts. */
    public boolean canCancel(LocalDateTime nowUtc) {
        return (status == BookingStatus.REQUESTED || status == BookingStatus.HELD || status == BookingStatus.CONFIRMED)
                && nowUtc.isBefore(getStartsAt());
    }

    /** True when cancelling now still qualifies for a full refund (OQ-005). */
    public boolean qualifiesForFullRefund(LocalDateTime nowUtc) {
        return !nowUtc.isAfter(getStartsAt().minus(BookingPolicy.FULL_REFUND_NOTICE));
    }

    public boolean isWithinCheckInWindow(LocalDateTime nowUtc) {
        return !nowUtc.isBefore(getStartsAt().minus(BookingPolicy.CHECK_IN_EARLY)) && !isPastNoShowDeadline(nowUtc);
    }

    public boolean isPastNoShowDeadline(LocalDateTime nowUtc) {
        return nowUtc.isAfter(getStartsAt().plus(BookingPolicy.NO_SHOW_AFTER));
    }

    public void confirm(LocalDateTime nowUtc) {
        require(status == BookingStatus.HELD || status == BookingStatus.REQUESTED, "xác nhận");
        status = BookingStatus.CONFIRMED;
        confirmedAt = Utc.in(nowUtc);
    }

    public void cancel() {
        require(status == BookingStatus.REQUESTED || status == BookingStatus.HELD || status == BookingStatus.CONFIRMED, "hủy");
        status = BookingStatus.CANCELLED;
    }

    public void markCheckedIn(LocalDateTime nowUtc) {
        require(status == BookingStatus.CONFIRMED && isWithinCheckInWindow(nowUtc), "check-in");
        status = BookingStatus.CHECKED_IN;
        checkedInAt = Utc.in(nowUtc);
    }

    public void markCheckedOut(LocalDateTime nowUtc) {
        require(status == BookingStatus.CHECKED_IN && !nowUtc.isBefore(getStartsAt())
                && getCheckedInAt() != null && !nowUtc.isBefore(getCheckedInAt()), "check-out");
        status = BookingStatus.COMPLETED;
        checkedOutAt = Utc.in(nowUtc);
    }

    public void markNoShow() {
        require(status == BookingStatus.CONFIRMED, "đánh dấu vắng mặt");
        status = BookingStatus.NO_SHOW;
    }

    public void expire() {
        require(status == BookingStatus.HELD, "hết hạn giữ");
        status = BookingStatus.EXPIRED;
    }

    public void reschedule(LocalDateTime startsAtUtc, LocalDateTime endsAtUtc) {
        require(status == BookingStatus.HELD || status == BookingStatus.CONFIRMED, "đổi lịch");
        this.startsAt = Utc.in(startsAtUtc);
        this.endsAt = Utc.in(endsAtUtc);
    }

    private void require(boolean allowed, String action) {
        if (!allowed) throw new IllegalStateTransitionException(status, action);
    }

    // ---- setters for creation-time attributes ---------------------------------------------------

    public void linkCustomer(Long customerAccountId, Long createdByAccountId) {
        this.customerAccountId = customerAccountId;
        this.createdByAccountId = createdByAccountId;
    }

    public void walkInContact(String name, String phone) {
        this.walkInName = name;
        this.walkInPhone = phone;
    }

    public void linkOccurrence(Long occurrenceId) { this.occurrenceId = occurrenceId; }

    public void priceTotal(BigDecimal total) { this.confirmedTotal = total; }

    public void markConfirmedAt(LocalDateTime nowUtc) { this.confirmedAt = Utc.in(nowUtc); }

    // ---- getters --------------------------------------------------------------------------------

    public Long getId() { return id; }
    public long getBranchId() { return branchId; }
    public long getCourtTypeId() { return courtTypeId; }
    public Long getOccurrenceId() { return occurrenceId; }
    public Long getCustomerAccountId() { return customerAccountId; }
    public Long getCreatedByAccountId() { return createdByAccountId; }
    public String getWalkInName() { return walkInName; }
    public String getWalkInPhone() { return walkInPhone; }
    public SourceKind getSourceKind() { return sourceKind; }
    public int getRequestedCourtCount() { return requestedCourtCount; }
    public LocalDateTime getStartsAt() { return Utc.out(startsAt); }
    public LocalDateTime getEndsAt() { return Utc.out(endsAt); }
    public BookingStatus getStatus() { return status; }
    public CollectionMode getCollectionMode() { return collectionMode; }
    public BigDecimal getConfirmedTotal() { return confirmedTotal; }
    public LocalDateTime getConfirmedAt() { return Utc.out(confirmedAt); }
    public LocalDateTime getCheckedInAt() { return Utc.out(checkedInAt); }
    public LocalDateTime getCheckedOutAt() { return Utc.out(checkedOutAt); }
    public String getBookingRequestId() { return bookingRequestId; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof Booking booking && id != null && id.equals(booking.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
