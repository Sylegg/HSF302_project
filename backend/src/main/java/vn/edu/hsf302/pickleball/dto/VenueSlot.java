package vn.edu.hsf302.pickleball.dto;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import vn.edu.hsf302.pickleball.exception.ContractException;

/** One same-day interval in venue local time. */
public record VenueSlot(LocalDateTime start, LocalDateTime end) {
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    public VenueSlot {
        if (start == null || end == null || !start.isBefore(end) || !start.toLocalDate().equals(end.toLocalDate())) {
            throw ContractException.validation("Khoảng giờ phải nằm trong cùng một ngày.");
        }
    }

    public LocalDateTime utcStart() { return utc(start); }
    public LocalDateTime utcEnd() { return utc(end); }

    private static LocalDateTime utc(LocalDateTime local) {
        return local.atZone(ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }

    public static LocalDateTime local(LocalDateTime utc) {
        return utc.atOffset(ZoneOffset.UTC).atZoneSameInstant(ZONE).toLocalDateTime();
    }
}
