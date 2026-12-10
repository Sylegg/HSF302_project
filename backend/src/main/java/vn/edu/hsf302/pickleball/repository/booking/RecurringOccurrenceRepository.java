package vn.edu.hsf302.pickleball.repository.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.booking.RecurringOccurrence;

public interface RecurringOccurrenceRepository extends JpaRepository<RecurringOccurrence, Long> {
    List<RecurringOccurrence> findBySlotIdInOrderByOriginalPlayDateAscOriginalStartsAtAsc(Collection<Long> slotIds);

    boolean existsBySlotIdAndOriginalPlayDateAndOriginalStartsAtAndOriginalEndsAt(long slotId, LocalDate date,
            LocalTime startsAt, LocalTime endsAt);
}
