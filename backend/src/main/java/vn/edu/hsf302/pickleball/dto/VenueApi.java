package vn.edu.hsf302.pickleball.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.fasterxml.jackson.databind.deser.std.StdScalarDeserializer;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class VenueApi {
    private VenueApi() {}

    public record BranchRequest(String name, String operatingStatus, String address) {
        public BranchRequest(String name, String operatingStatus) { this(name, operatingStatus, null); }
    }
    public record HoursRequest(List<Hour> slots) {}
    public record Hour(int isoWeekday, String openTime, String closeTime) {}
    public record CourtTypeRequest(String name, String description) {}
    public record CourtRequest(@JsonDeserialize(using = WireString.class) String courtTypeId,
                        String courtCode, String courtStatus) {}
    public record PriceRequest(@JsonDeserialize(using = WireString.class) String courtTypeId,
                        String dayGroup, String startTime, String endTime,
                        LocalDate effectiveFrom, LocalDate effectiveUntil,
                        @JsonDeserialize(using = WireString.class) String blockPrice) {}
    public record WeeklyPriceRequest(@JsonDeserialize(using = WireString.class) String courtTypeId,
                                     String startTime, String endTime, LocalDate effectiveFrom, LocalDate effectiveUntil,
                                     @JsonDeserialize(using = WireString.class) String weekdayPrice,
                                     @JsonDeserialize(using = WireString.class) String weekendPrice) {}
    public record MaintenanceRequest(@JsonDeserialize(contentUsing = WireString.class) List<String> courtIds,
                              LocalDate date, String startTime, String endTime, String reason) {}
    public record ServiceRequest(String name, String kind, String unitLabel) {}
    public record OfferingRequest(@JsonDeserialize(using = WireString.class) String serviceId,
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

    public record BranchOption(String branchId, String name) {}
    public record BranchView(String branchId, String name, String operatingStatus, List<Hour> slots, String address) {}
    public record CourtTypeView(String courtTypeId, String name, String description) {}
    public record CourtView(String courtId, String branchId, String courtTypeId, String courtCode, String courtStatus) {}
    public record PriceView(String priceId, String branchId, PriceRequest rule) {}
    public record PricingReadinessView(String operatingStatus, LocalDate from, LocalDate through,
                                      List<PricingTypeReadiness> courtTypes) {}
    public record PricingTypeReadiness(String courtTypeId, String name, int activeCourtCount,
                                      List<String> openGroups, List<String> unpricedGroups, List<String> bookableGroups,
                                      List<PriceGap> gaps,
                                      List<PriceAlert> outsideHours, List<PriceAlert> expiring) {}
    public record PriceGap(LocalDate date, String startTime, String endTime, String reason) {}
    public record PriceAlert(String priceId, LocalDate date) {}
    public record MaintenanceView(String maintenanceId, List<String> courtIds, Instant startsAt, Instant endsAt, String status) {}
    public record ScheduleCourt(String courtId, String courtCode, String courtTypeName, String courtStatus) {}
    public record ScheduleAllocation(String allocationId, String courtId, Instant startsAt, Instant endsAt,
            String status, Instant holdExpiresAt, String bookingId, String maintenanceReason, String tournamentId,
            Integer matchNo) {}
    public record CourtScheduleView(String branchName, String operatingStatus, Instant dayStartsAt, Instant checkedAt, List<Hour> hours,
            List<ScheduleCourt> courts, List<ScheduleAllocation> allocations) {}
    public record PriceBlockView(String startTime, String endTime, int courtCount, String unitPrice, String amount) {}
    public record QuoteView(String courtFee, String coachFee, String total, String currency, List<PriceBlockView> blocks) {}
    public record AvailabilityView(String branchId, String courtTypeId, boolean available, int availableCourtCount,
                            int maxCourtsPerBooking,
                            QuoteView quote, Boolean coachAvailable, String coachUnavailableReason, Instant checkedAt) {}

    public record DayAvailability(List<Hour> hours, List<StartOption> starts, Instant checkedAt) {}
    public record StartOption(String startTime, String endTime, int availableCourtCount, String status, String pricePerCourt) {}
    public record ServiceView(String serviceId, String name, String kind, String unitLabel) {}
    public record OfferingView(String offeringId, String branchId, String serviceId, String unitPrice,
                               String availabilityStatus, String serviceName, String serviceKind, String unitLabel,
                               String imageUrl) {}
}
