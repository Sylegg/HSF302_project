package vn.edu.hsf302.pickleball.dto.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * JSON contract of the Booking module. IDs travel as strings (BIGINT safe), money as decimal strings,
 * venue-local dates as yyyy-MM-dd and times as HH:mm. Absolute timestamps are UTC instants.
 */
public final class BookingApi {
    private BookingApi() {}

    // ---- requests -------------------------------------------------------------------------------

    public record BookingRequest(String branchId, String courtTypeId, LocalDate date, String startTime,
                                 String endTime, Integer courtCount, String collectionMode, String bookingRequestId,
                                 CoachSlotRequest coachSlot, String voucherId, java.math.BigDecimal expectedTotal) {
        public BookingRequest(String branchId, String courtTypeId, LocalDate date, String startTime,
                              String endTime, Integer courtCount, String collectionMode, String bookingRequestId,
                              CoachSlotRequest coachSlot) {
            this(branchId, courtTypeId, date, startTime, endTime, courtCount, collectionMode,
                    bookingRequestId, coachSlot, null, null);
        }
    }

    public record CollectionRequest(String channel, String evidenceRef, java.math.BigDecimal observedAmount) {}

    public record CoachSlotRequest(String coachId, LocalTime startTime, LocalTime endTime) {}

    public record WalkInRequest(String courtTypeId, LocalDate date, String startTime, String endTime,
                                Integer courtCount, String contactName, String contactPhone, String bookingRequestId) {}

    public record RescheduleRequest(LocalDate date, String startTime, String endTime) {}

    public record CancelRequest(String reason) {}

    public record ReplaceCourtRequest(String currentCourtId, String replacementCourtId) {}

    public record WeeklySlot(Integer isoWeekday, String startTime, String endTime) {}

    public record RecurringRequest(String branchId, String courtTypeId, Integer courtCount, LocalDate periodStart,
                                   LocalDate periodEnd, List<WeeklySlot> weeklySlots, String bookingRequestId) {}

    public record SlotInput(LocalDate date, String startTime, String endTime) {}

    /** action: keep (default), omit or replace (requires replacement). */
    public record OccurrenceChoice(LocalDate originalDate, String originalStartTime, String originalEndTime,
                                   String action, SlotInput replacement) {}

    public record RecurringConfirmRequest(RecurringRequest series, List<OccurrenceChoice> choices) {}

    // ---- views ----------------------------------------------------------------------------------

    public record Slot(LocalDate date, String startTime, String endTime) {}

    public record CourtRef(String courtId, String courtCode, String allocationStatus) {}

    public record PriceBlockView(Instant startsAt, String localTime, int courtQuantity, String unitPrice, String amount) {}

    public record HistoryView(String eventKind, Instant happenedAt, String actorAccountId, String statusBefore,
                              String statusAfter, Instant startsBefore, Instant endsBefore, Instant startsAfter,
                              Instant endsAfter, String priceBefore, String priceAfter, String reason, String operatorName) {}

    public record BookingView(String bookingId, String branchId, String branchName, String courtTypeId,
                              String courtTypeName, int courtCount, Slot slot, Instant startsAt, Instant endsAt,
                              String status, String sourceKind, String collectionMode, String total, String currency,
                              String orderId, String orderStatus, boolean paid, List<String> courtCodes,
                              List<CourtRef> courts, Instant holdExpiresAt, String customerAccountId,
                              String customerName, String customerPhone, String walkInName, String walkInPhone, String occurrenceId, String seriesId,
                              Instant confirmedAt, Instant checkedInAt, Instant checkedOutAt,
                              boolean fullRefundEligible, List<PriceBlockView> priceBlocks,
                              List<HistoryView> history, PriceSummary priceSummary,
                              List<CoachSessionView> coachSessions, List<PaymentView> payments, Integer outstandingRentals) {}

    public record CoachSessionView(String reservationId, String coachId, String name, String bio,
                                   String specialization, Integer experienceYears, String hourlyPrice,
                                   Instant startsAt, Instant endsAt, String status, String fee, Instant endedAt, boolean samePriceOnly) {}

    public record PaymentView(String orderId, String transactionId, String method, Instant creditedAt, String amount) {}

    public record PriceSummary(String courtFee, String coachFee, String rentals, String sales,
                               String voucherDiscount, String total) {}

    public record PreviewOccurrence(Slot originalSlot, Slot proposedSlot, boolean available, String quote,
                                    String conflictCode, String conflictMessage, String proposedQuote) {}

    public record SeriesPreview(List<PreviewOccurrence> occurrences, int availableCount, int conflictCount,
                                String availableTotal, String currency) {}

    public record OccurrenceView(String occurrenceId, Slot originalSlot, String status, String bookingId,
                                 String bookingStatus, Slot actualSlot, String total, String orderId, boolean paid) {}

    public record SeriesView(String seriesId, String branchId, String branchName, String courtTypeId,
                             String courtTypeName, int courtCount, LocalDate periodStart, LocalDate periodEnd,
                             String status, String requestedByAccountId, List<WeeklySlot> weeklySlots,
                             List<OccurrenceView> occurrences, String total, String currency) {}
}
