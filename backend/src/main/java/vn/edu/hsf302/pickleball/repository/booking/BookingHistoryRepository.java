package vn.edu.hsf302.pickleball.repository.booking;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.booking.BookingHistory;

public interface BookingHistoryRepository extends JpaRepository<BookingHistory, Long> {
    List<BookingHistory> findByBookingIdOrderByHappenedAtAscIdAsc(long bookingId);
}
