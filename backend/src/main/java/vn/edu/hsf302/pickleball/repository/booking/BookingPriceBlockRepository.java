package vn.edu.hsf302.pickleball.repository.booking;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.booking.BookingPriceBlock;

public interface BookingPriceBlockRepository extends JpaRepository<BookingPriceBlock, Long> {
    List<BookingPriceBlock> findByBookingIdAndHistoryIdIsNullOrderByBlockStartsAt(long bookingId);

    List<BookingPriceBlock> findByHistoryIdOrderByBlockStartsAt(long historyId);

    List<BookingPriceBlock> findByBookingIdOrderByIdAsc(long bookingId);
}
