package vn.edu.hsf302.pickleball.support;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.security.access.AccessDeniedException;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;

/** Shared validation for the Venue REST and service boundaries. */
public final class VenueValidation {
    private VenueValidation() {}

    public static long id(String value) {
        try {
            if (value != null && value.matches("[1-9][0-9]{0,18}")) return Long.parseLong(value);
        } catch (NumberFormatException ignored) {
            // An identifier must fit in a SQL Server BIGINT.
        }
        throw ContractException.invalidRequest("ID phải là chuỗi số nguyên dương trong miền BIGINT.");
    }

    public static LocalTime time(String value) {
        if (value == null || !value.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) {
            throw ContractException.invalidRequest("Giờ phải theo định dạng HH:mm.");
        }
        return LocalTime.parse(value);
    }

    public static VenueSlot slot(LocalDate date, String start, String end) {
        if (date == null) throw ContractException.invalidRequest("Cần ngày sử dụng sân.");
        return new VenueSlot(date.atTime(time(start)), date.atTime(time(end)));
    }

    public static LocalDate bookableThrough(LocalDate venueToday) {
        return venueToday.plusDays(30); // DEC-016 default for TV2.
    }

    public static String text(String value, int max) {
        if (value == null || value.isBlank() || value.strip().length() > max) {
            throw ContractException.validation("Văn bản bắt buộc hoặc vượt độ dài cho phép.");
        }
        return value.strip();
    }

    public static String choice(String value, String first, String second) {
        if (!first.equals(value) && !second.equals(value)) {
            throw ContractException.validation("Giá trị cấu hình không hợp lệ.");
        }
        return value;
    }

    public static BigDecimal money(String value, boolean requirePositive) {
        if (value == null || !value.matches("[0-9]{1,15}(\\.[0-9]{1,4})?")) {
            throw ContractException.validation("Giá phải là số không âm, tối đa 15 chữ số phần nguyên và 4 chữ số lẻ.");
        }
        var amount = new BigDecimal(value);
        if (requirePositive && amount.signum() <= 0) {
            throw ContractException.validation("Giá sân phải lớn hơn 0.");
        }
        return amount;
    }

    public static PageQuery page(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw ContractException.invalidRequest("Tham số phân trang không hợp lệ.");
        }
        return new PageQuery(page, size);
    }

    public static void scope(Actor actor, long branchId) {
        if ("staff".equals(actor.role()) && !Long.valueOf(branchId).equals(actor.staffBranchId())) {
            throw ContractException.notFound();
        }
    }

    public static void requireOperator(Actor actor, long branchId) {
        if (!"staff".equals(actor.role()) && !"admin".equals(actor.role())) throw new AccessDeniedException("Operator required");
        scope(actor, branchId);
    }
}
