package vn.edu.hsf302.pickleball.support;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.entity.booking.BookingPolicy;
import vn.edu.hsf302.pickleball.exception.ContractException;

/**
 * Booking input rules. Syntax errors (missing value, not a number/UUID/time) are 400; well-formed values
 * that break a business relation (not on a 30-minute boundary, shorter than 60 minutes, end before start)
 * are 422.
 */
public final class BookingValidation {
    private BookingValidation() {}

    /** Parses and validates a play interval in venue-local time. */
    public static VenueSlot playSlot(LocalDate date, String start, String end) {
        if (date == null) throw ContractException.invalidRequest("Cần ngày chơi (yyyy-MM-dd).");
        LocalTime from = VenueValidation.time(start);
        LocalTime to = VenueValidation.time(end);
        if (!onBlock(from) || !onBlock(to)) {
            throw ContractException.validation("Giờ bắt đầu và kết thúc phải là phút 00 hoặc 30.");
        }
        if (!from.isBefore(to)) throw ContractException.validation("Giờ kết thúc phải sau giờ bắt đầu.");
        if (Duration.between(from, to).toMinutes() < BookingPolicy.MIN_DURATION_MINUTES) {
            throw ContractException.validation("Thời lượng tối thiểu là 60 phút.");
        }
        return new VenueSlot(date.atTime(from), date.atTime(to));
    }

    public static boolean onBlock(LocalTime time) {
        return time.getMinute() % BookingPolicy.SLOT_MINUTES == 0 && time.getSecond() == 0 && time.getNano() == 0;
    }

    public static void requireBookable(VenueSlot slot, LocalDateTime nowUtc) {
        if (!slot.utcStart().isAfter(nowUtc)) {
            throw ContractException.validation("Không thể đặt khung giờ đã bắt đầu hoặc đã qua.");
        }
        var today = VenueSlot.local(nowUtc).toLocalDate();
        if (slot.start().toLocalDate().isAfter(VenueValidation.bookableThrough(today))) {
            throw ContractException.validation("Chỉ có thể đặt sân trong vòng 30 ngày tới.");
        }
    }

    public static int courtCount(Integer value) {
        if (value == null) throw ContractException.invalidRequest("Cần số sân.");
        if (value < 1 || value > BookingPolicy.MAX_COURTS_PER_BOOKING) {
            throw ContractException.validation("Số sân phải từ 1 đến " + BookingPolicy.MAX_COURTS_PER_BOOKING + ".");
        }
        return value;
    }

    public static UUID requestId(String value) {
        if (value == null || value.isBlank()) throw ContractException.invalidRequest("Cần bookingRequestId (UUID).");
        try {
            UUID id = UUID.fromString(value.strip());
            if (!id.toString().equalsIgnoreCase(value.strip())) throw new IllegalArgumentException();
            return id;
        } catch (IllegalArgumentException ex) {
            throw ContractException.invalidRequest("bookingRequestId phải là UUID.");
        }
    }

    public static String collectionMode(String value) {
        if (value == null) return "online";
        if (!"online".equals(value) && !"at_venue".equals(value)) {
            throw ContractException.validation("Hình thức thu chỉ nhận online hoặc at_venue.");
        }
        return value;
    }

    /** Strips spaces/dots/dashes and converts +84 to 0. Vietnamese numbers have 10 digits. */
    public static String phone(String value) {
        if (value == null || value.isBlank()) throw ContractException.validation("Cần số điện thoại liên hệ.");
        String normalized = value.replaceAll("[\\s.\\-()]", "");
        if (normalized.startsWith("+84")) normalized = "0" + normalized.substring(3);
        if (!normalized.matches("0[0-9]{9}") || normalized.length() > 32) {
            throw ContractException.validation("Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0 hoặc +84.");
        }
        return normalized;
    }

    public static String name(String value) {
        if (value == null || value.isBlank()) throw ContractException.validation("Cần tên người liên hệ.");
        String name = value.strip().replaceAll("\\s+", " ");
        if (name.length() > 160) throw ContractException.validation("Tên tối đa 160 ký tự.");
        return name;
    }

    public static String reason(String value) {
        if (value == null || value.isBlank()) return null;
        String reason = value.strip();
        if (reason.length() > 1000) throw ContractException.validation("Lý do tối đa 1000 ký tự.");
        return reason;
    }
}
