package vn.edu.hsf302.pickleball.venue;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.fasterxml.jackson.databind.deser.std.StdScalarDeserializer;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import vn.edu.hsf302.pickleball.shared.contract.Actor;
import vn.edu.hsf302.pickleball.shared.contract.PageQuery;
import vn.edu.hsf302.pickleball.shared.web.ContractException;

final class VenueApi {
    private VenueApi() {}

    record BranchRequest(String name, String operatingStatus) {}
    record HoursRequest(List<Hour> slots) {}
    record Hour(int isoWeekday, String openTime, String closeTime) {}
    record CourtTypeRequest(String name, String description) {}
    record CourtRequest(@JsonDeserialize(using = WireString.class) String courtTypeId,
                        String courtCode, String courtStatus) {}
    record PriceRequest(@JsonDeserialize(using = WireString.class) String courtTypeId,
                        String dayGroup, String startTime, String endTime,
                        LocalDate effectiveFrom, LocalDate effectiveUntil,
                        @JsonDeserialize(using = WireString.class) String blockPrice) {}
    record MaintenanceRequest(@JsonDeserialize(contentUsing = WireString.class) List<String> courtIds,
                              LocalDate date, String startTime, String endTime, String reason) {}
    record ServiceRequest(String name, String kind, String unitLabel) {}
    record OfferingRequest(@JsonDeserialize(using = WireString.class) String serviceId,
                           @JsonDeserialize(using = WireString.class) String unitPrice, String availabilityStatus) {}

    // IDs and money are JSON strings so clients can preserve BIGINT and decimal precision.
    static final class WireString extends StdScalarDeserializer<String> {
        WireString() {
            super(String.class);
        }

        @Override
        public String deserialize(JsonParser parser, DeserializationContext context) throws IOException {
            if (!parser.hasToken(JsonToken.VALUE_STRING)) {
                return context.reportInputMismatch(String.class, "Expected a JSON string for an ID or monetary value");
            }
            return parser.getText();
        }
    }

    record BranchOption(String branchId, String name) {}
    record BranchView(String branchId, String name, String operatingStatus, List<Hour> slots) {}
    record CourtTypeView(String courtTypeId, String name, String description) {}
    record CourtView(String courtId, String branchId, String courtTypeId, String courtCode, String courtStatus) {}
    record PriceView(String priceId, String branchId, PriceRequest rule) {}
    record MaintenanceView(String maintenanceId, List<String> courtIds, Instant startsAt, Instant endsAt, String status) {}
    record QuoteView(String courtFee, String coachFee, String total, String currency) {}
    record AvailabilityView(String branchId, String courtTypeId, boolean available, int availableCourtCount,
                            QuoteView quote, Boolean coachAvailable, Instant checkedAt) {}
    record ServiceView(String serviceId, String name, String kind, String unitLabel) {}
    record OfferingView(String offeringId, String branchId, String serviceId, String unitPrice, String availabilityStatus) {}

    static long id(String value) {
        try {
            if (value != null && value.matches("[1-9][0-9]{0,18}")) return Long.parseLong(value);
        } catch (NumberFormatException ignored) {
            // An identifier must fit in a SQL Server BIGINT.
        }
        throw ContractException.invalidRequest("ID phải là chuỗi số nguyên dương trong miền BIGINT.");
    }

    static LocalTime time(String value) {
        if (value == null || !value.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) {
            throw ContractException.invalidRequest("Giờ phải theo định dạng HH:mm.");
        }
        return LocalTime.parse(value);
    }

    static VenueSlot slot(LocalDate date, String start, String end) {
        if (date == null) throw ContractException.invalidRequest("Cần ngày sử dụng sân.");
        return new VenueSlot(date.atTime(time(start)), date.atTime(time(end)));
    }

    static String text(String value, int max) {
        if (value == null || value.isBlank() || value.strip().length() > max) {
            throw ContractException.validation("Văn bản bắt buộc hoặc vượt độ dài cho phép.");
        }
        return value.strip();
    }

    static String choice(String value, String first, String second) {
        if (!first.equals(value) && !second.equals(value)) {
            throw ContractException.validation("Giá trị cấu hình không hợp lệ.");
        }
        return value;
    }

    static BigDecimal money(String value, boolean requirePositive) {
        if (value == null || !value.matches("[0-9]{1,15}(\\.[0-9]{1,4})?")) {
            throw ContractException.validation("Giá phải là chuỗi thập phân DECIMAL(19,4).");
        }
        var amount = new BigDecimal(value);
        if (requirePositive && amount.signum() <= 0) {
            throw ContractException.validation("Giá sân phải lớn hơn 0.");
        }
        return amount;
    }

    static PageQuery page(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw ContractException.invalidRequest("Tham số phân trang không hợp lệ.");
        }
        return new PageQuery(page, size);
    }

    static void scope(Actor actor, long branchId) {
        if ("staff".equals(actor.role()) && !Long.valueOf(branchId).equals(actor.staffBranchId())) {
            throw ContractException.notFound();
        }
    }
}
