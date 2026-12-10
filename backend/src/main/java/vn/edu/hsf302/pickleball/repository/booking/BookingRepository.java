package vn.edu.hsf302.pickleball.repository.booking;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /** Locks the Booking row by primary key for the rest of the transaction. */
    @Query(value = "SELECT * FROM dbo.booking WITH (UPDLOCK, HOLDLOCK) WHERE booking_id = :id", nativeQuery = true)
    Optional<Booking> findByIdForUpdate(@Param("id") long id);

    Optional<Booking> findByIdAndCustomerAccountId(Long id, Long customerAccountId);

    Page<Booking> findByCustomerAccountId(Long customerAccountId, Pageable pageable);

    Page<Booking> findByCustomerAccountIdAndStatusIn(Long customerAccountId, Collection<BookingStatus> statuses,
                                                    Pageable pageable);

    Page<Booking> findByBranchIdAndStartsAtGreaterThanEqualAndStartsAtLessThan(long branchId, java.time.Instant fromUtc,
                                                                              java.time.Instant toUtc, Pageable pageable);

    @Query(value = """
            SELECT * FROM dbo.booking
            WHERE created_by_account_id = :actor AND booking_request_id = CONVERT(uniqueidentifier, :requestId)
            """, nativeQuery = true)
    Optional<Booking> findByBookingRequestId(@Param("actor") long createdByAccountId, @Param("requestId") String requestId);

    /** Held bookings whose earliest court hold has passed (input for the expiry job). */
    @Query(value = """
            SELECT b.booking_id FROM dbo.booking b
            WHERE b.booking_status = 'held' AND EXISTS (
                SELECT 1 FROM dbo.court_allocation a
                WHERE a.booking_id = b.booking_id AND a.allocation_status = 'held' AND a.hold_expires_at <= SYSUTCDATETIME())
            ORDER BY b.booking_id
            """, nativeQuery = true)
    List<Long> findExpiredHeld();

    Optional<Booking> findByOccurrenceId(Long occurrenceId);

    List<Booking> findByOccurrenceIdIn(Collection<Long> occurrenceIds);
}
