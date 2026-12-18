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
@Table(schema = "dbo", name = "coach_reservation")
public class BookingCoachReservation {
    @Id
    @Column(name = "coach_reservation_id")
    private Long id;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "reservation_status", length = 32)
    private String status;

    @Column(name = "starts_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant startsAt;

    @Column(name = "ends_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant endsAt;

    @Column(name = "ended_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant endedAt;

    @Column(name = "hold_expires_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant holdExpiresAt;

    protected BookingCoachReservation() {}
}
