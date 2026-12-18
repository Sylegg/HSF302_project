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

    @Query("select b from Booking b where b.createdByAccountId = :actor and b.bookingRequestId = :requestId")
    Optional<Booking> findByBookingRequestId(@Param("actor") long createdByAccountId, @Param("requestId") String requestId);

    /** Held bookings whose earliest court hold has passed (input for the expiry job). */
    @Query("""
            select b.id from Booking b where b.status = HELD and exists (
                select 1 from CourtAllocation a where a.bookingId = b.id and a.status = 'held'
                  and a.holdExpiresAt <= cast(function('sysutcdatetime') as Instant))
            order by b.id
            """)
    List<Long> findExpiredHeld();

    Optional<Booking> findByOccurrenceId(Long occurrenceId);

    List<Booking> findByOccurrenceIdIn(Collection<Long> occurrenceIds);
}
