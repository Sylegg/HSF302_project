package vn.edu.hsf302.pickleball.repository.booking;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import vn.edu.hsf302.pickleball.entity.booking.CourtAllocation;

public interface BookingOperationsRepository extends Repository<CourtAllocation, Long> {
    record ActiveAllocation(Long allocationId, Long courtId) {}

    @Modifying
    @Query("update Order o set o.amountDue = :total where o.id = :orderId")
    void setOrderAmount(long orderId, BigDecimal total);

    @Query("select b.courtTypeId from Booking b where b.id = :bookingId")
    Optional<Long> courtTypeId(long bookingId);

    @Query("select b.requestedCourtCount from Booking b where b.id = :bookingId")
    int requestedCount(long bookingId);

    @Query("select min(a.holdExpiresAt) from CourtAllocation a where a.bookingId = :bookingId and a.status = 'held'")
    Instant holdDeadline(long bookingId);

    @Modifying
    @Query("""
            update CourtAllocation a set a.holdExpiresAt = case when :oldHold < a.startsAt then :oldHold else a.startsAt end
            where a.bookingId = :bookingId and a.status = 'held'
            """)
    void limitHold(long bookingId, Instant oldHold);

    @Query("""
            select count(a) from CourtAllocation a
            where a.bookingId = :bookingId and a.status = 'held' and a.holdExpiresAt <= :now
            """)
    int expiredHolds(long bookingId, Instant now);

    @Modifying
    @Query("""
            update CourtAllocation a set a.status = 'allocated', a.holdExpiresAt = null
            where a.bookingId = :bookingId and a.status = 'held'
            """)
    void confirmHolds(long bookingId);

    @Query("select count(a) from CourtAllocation a where a.bookingId = :bookingId and a.status = 'in_use'")
    int countInUse(long bookingId);

    @Query("""
            select count(a) from CourtAllocation a
            join BookingCourt c on c.id = a.courtId join Branch b on b.id = c.branchId
            where a.bookingId = :bookingId and a.status in ('allocated','in_use')
              and (c.status <> 'active' or b.status <> 'active' or exists (
                  select 1 from CourtAllocation other where other.courtId = a.courtId
                    and other.id <> a.id and other.status = 'in_use'))
            """)
    int countBlocked(long bookingId);

    @Modifying
    @Query("""
            update CourtAllocation a set a.status = 'in_use'
            where a.bookingId = :bookingId and a.status = 'allocated'
            """)
    int startUse(long bookingId);

    @Modifying
    @Query("""
            update BookingCoachReservation r set r.endedAt = :now, r.status = 'completed'
            where r.bookingId = :bookingId and r.id = :reservationId and r.status = 'confirmed'
              and r.startsAt <= :now and r.endsAt > :now and r.endedAt is null
            """)
    int endCoach(long bookingId, long reservationId, Instant now);

    @Modifying
    @Query("""
            update BookingCoachReservation r set r.status = 'completed', r.holdExpiresAt = null,
                r.endedAt = case when r.endsAt > :now then :now else r.endsAt end
            where r.bookingId = :bookingId and r.status = 'confirmed'
            """)
    void completeCoaches(long bookingId, Instant now);

    @Query("""
            select a.id from CourtAllocation a where a.bookingId = :bookingId
            and a.courtId = :current and a.status in ('held','allocated','in_use')
            """)
    List<Long> allocationsForCourt(long bookingId, long current);

    @Query("select a.status from CourtAllocation a where a.id = :allocationId")
    String allocationStatus(long allocationId);

    @Modifying
    @Query("update CourtAllocation a set a.status = 'in_use' where a.id = :allocationId")
    void resumeUse(long allocationId);

    @Query("""
            select c.code from BookingCourt c where c.id in (:current, :replacement)
            order by case when c.id = :current then 0 else 1 end
            """)
    List<String> replacementCodes(long current, long replacement);

    @Modifying
    @Query("""
            update CourtAllocation a set a.status = 'expired', a.releasedAt = :now
            where a.bookingId = :bookingId and a.status = 'held'
            """)
    void expireHolds(long bookingId, Instant now);

    @Query("select b.branchId from Booking b where b.id = :bookingId")
    Optional<Long> branchId(long bookingId);

    @Query("""
            select new vn.edu.hsf302.pickleball.repository.booking.BookingOperationsRepository$ActiveAllocation(a.id, a.courtId)
            from CourtAllocation a where a.bookingId = :bookingId and a.status in ('held','allocated','in_use') order by a.id
            """)
    List<ActiveAllocation> activeAllocations(long bookingId);

    @Query("select count(t) > 0 from BookingCourtType t where t.id = :typeId")
    boolean courtTypeExists(long typeId);

    @Query("select o.slot.series.id from RecurringOccurrence o where o.id = :occurrenceId")
    long seriesIdOf(long occurrenceId);
}
