package vn.edu.hsf302.pickleball.service.coach;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.LocalDateTime;
import java.time.LocalTime;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CoachSlotRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;

class CoachScheduleTest {
    private final CoachSchedule coaches = new CoachSchedule(null, null, null, null);
    private final LocalDateTime bookingStart = LocalDateTime.of(2026, 12, 10, 18, 0);

    /** Kiểm tra dùng đúng ngày địa phương của Booking khi UTC ở ngày trước. */
    @Test
    void acceptsOneHourOnNextLocalDate() {
        var slot = coaches.slot(bookingStart, new CoachSlotRequest("1", LocalTime.of(1, 0), LocalTime.of(2, 0)));
        assertEquals(bookingStart, slot.utcStart());
        assertEquals(bookingStart.plusHours(1), slot.utcEnd());
    }

    /** Từ chối lượt ngắn hơn một giờ hoặc sai ranh giới block. */
    @Test
    void rejectsInvalidDurationAndBlockBoundary() {
        assertEquals("Thời gian thuê HLV tối thiểu 60 phút.", assertThrows(ContractException.class, () ->
                coaches.slot(bookingStart, new CoachSlotRequest("1", LocalTime.of(1, 0), LocalTime.of(1, 30)))).getMessage());
        assertEquals("Giờ thuê HLV phải ở mốc phút 00 hoặc 30.", assertThrows(ContractException.class, () ->
                coaches.slot(bookingStart, new CoachSlotRequest("1", LocalTime.of(1, 15), LocalTime.of(2, 15)))).getMessage());
    }
}
