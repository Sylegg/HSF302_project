package vn.edu.hsf302.pickleball.repository.booking;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.booking.RecurringSlot;

public interface RecurringSlotRepository extends JpaRepository<RecurringSlot, Long> {
    List<RecurringSlot> findBySeriesIdOrderByWeekdayAscStartsAtAsc(long seriesId);
}
