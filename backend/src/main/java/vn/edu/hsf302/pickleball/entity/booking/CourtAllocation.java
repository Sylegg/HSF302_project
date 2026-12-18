package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Partial mapping for booking queries and conditional updates. Creation belongs to the schedule module. */
@Entity
@Table(schema = "dbo", name = "court_allocation")
public class CourtAllocation {
    @Id
    @Column(name = "allocation_id")
    private Long id;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "court_id")
    private Long courtId;

    @Column(name = "allocation_status", length = 32)
    private String status;

    @Column(name = "starts_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant startsAt;

    @Column(name = "hold_expires_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant holdExpiresAt;

    @Column(name = "released_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant releasedAt;

    protected CourtAllocation() {}
}
