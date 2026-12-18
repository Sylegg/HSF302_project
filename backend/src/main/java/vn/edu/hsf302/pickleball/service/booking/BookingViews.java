package vn.edu.hsf302.pickleball.service.booking;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import vn.edu.hsf302.pickleball.repository.booking.BookingReadRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingReadRepository.Allocation;
import vn.edu.hsf302.pickleball.repository.booking.BookingReadRepository.Contact;
import org.springframework.stereotype.Component;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.entity.booking.BookingHistory;
import vn.edu.hsf302.pickleball.entity.booking.BookingPriceBlock;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingPriceBlockRepository;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;

/** Builds read models for Bookings. Court codes are revealed to customers only after confirmation. */
@Component
public class BookingViews {
    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final BookingReadRepository reads;
    private final BookingHistoryRepository histories;
    private final BookingPriceBlockRepository blocks;
    private final OrderBookingPort orders;

    BookingViews(BookingReadRepository reads, BookingHistoryRepository histories, BookingPriceBlockRepository blocks,
                 OrderBookingPort orders) {
        this.reads = reads;
        this.histories = histories;
        this.blocks = blocks;
        this.orders = orders;
    }

    private Map<Long, Contact> contacts(List<Booking> bookings, Actor viewer) {
        if (viewer == null || !("admin".equals(viewer.role()) || "staff".equals(viewer.role()))) return Map.of();
        var ids = bookings.stream().map(Booking::getCustomerAccountId).filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) return Map.of();
        return reads.contacts(ids);
    }

    public List<BookingView> summaries(List<Booking> bookings, Actor viewer) {
        var contacts = contacts(bookings, viewer);
        return bookings.stream().map(b -> view(b, viewer, false, contacts)).toList();
    }

    public BookingView view(Booking b, Actor viewer, boolean detail) {
        return view(b, viewer, detail, contacts(List.of(b), viewer));
    }

    private BookingView view(Booking b, Actor viewer, boolean detail, Map<Long, Contact> contacts) {
        var customer = b.getCustomerAccountId() == null ? null : contacts.get(b.getCustomerAccountId());
        boolean operator = viewer != null && !"customer".equals(viewer.role());
        var shown = reads.visibleAllocations(b.getId(),
                b.getStatus() == BookingStatus.COMPLETED ? b.getRequestedCourtCount() : 0);
        Instant holdExpiresAt = b.getStatus() == BookingStatus.HELD
                ? shown.stream().map(Allocation::holdExpiresAt).filter(Objects::nonNull)
                    .min(Comparator.naturalOrder()).map(BookingViews::instant).orElse(null)
                : null;
        List<String> codes = b.getStatus() == BookingStatus.HELD && !operator
                ? List.of() : shown.stream().map(Allocation::courtCode).distinct().toList();
        List<CourtRef> courts = operator
                ? shown.stream().map(a -> new CourtRef(Long.toString(a.courtId()), a.courtCode(), a.status())).toList()
                : List.of();
        var order = orders.find(b.getId());
        var local = VenueSlot.local(b.getStartsAt());
        var localEnd = VenueSlot.local(b.getEndsAt());
        String seriesId = b.getOccurrenceId() == null ? null : reads.seriesForOccurrence(b.getOccurrenceId());
        var now = LocalDateTime.now(ZoneOffset.UTC);
        return new BookingView(Long.toString(b.getId()), Long.toString(b.getBranchId()), reads.branchName(b.getBranchId()),
                Long.toString(b.getCourtTypeId()), reads.courtTypeName(b.getCourtTypeId()), b.getRequestedCourtCount(),
                new Slot(local.toLocalDate(), local.format(HH_MM), localEnd.format(HH_MM)),
                instant(b.getStartsAt()), instant(b.getEndsAt()), b.getStatus().code(), b.getSourceKind().code(),
                b.getCollectionMode().code(), money(order.map(o -> o.amountDue()).orElse(b.getConfirmedTotal())), order.map(o -> o.currency()).orElse("VND"),
                order.map(o -> Long.toString(o.orderId())).orElse(null), order.map(o -> o.status()).orElse(null),
                order.map(o -> o.collected()).orElse(false), codes, courts, holdExpiresAt,
                id(b.getCustomerAccountId()), customer == null ? null : customer.name(),
                customer == null ? null : customer.phone(), b.getWalkInName(), operator ? b.getWalkInPhone() : mask(b.getWalkInPhone()),
                id(b.getOccurrenceId()), seriesId, instant(b.getConfirmedAt()), instant(b.getCheckedInAt()),
                instant(b.getCheckedOutAt()), b.canCancel(now) && b.qualifiesForFullRefund(now),
                detail ? priceBlocks(b.getId()) : null, detail ? history(b.getId(), operator) : null,
                detail && order.isPresent() ? reads.priceSummary(b.getId()) : null,
                detail ? reads.coachSessions(b.getId()) : null, detail ? reads.payments(b.getId()) : null,
                operator && b.getStatus()==BookingStatus.CHECKED_IN ? reads.outstandingRentals(b.getId()) : null);
    }

    /** The current price snapshot: the blocks of the latest reschedule, otherwise the original quote. */
    public List<BookingPriceBlock> currentBlocks(long bookingId) {
        Map<Long, List<BookingPriceBlock>> byHistory = new TreeMap<>();
        List<BookingPriceBlock> original = new ArrayList<>();
        for (var block : blocks.findByBookingIdOrderByIdAsc(bookingId)) {
            if (block.getHistoryId() == null) original.add(block);
            else byHistory.computeIfAbsent(block.getHistoryId(), k -> new ArrayList<>()).add(block);
        }
        var latest = byHistory.isEmpty() ? original : ((TreeMap<Long, List<BookingPriceBlock>>) byHistory).lastEntry().getValue();
        return latest.stream().sorted(Comparator.comparing(BookingPriceBlock::getBlockStartsAt)).toList();
    }

    private List<PriceBlockView> priceBlocks(long bookingId) {
        return currentBlocks(bookingId).stream().map(block -> new PriceBlockView(instant(block.getBlockStartsAt()),
                VenueSlot.local(block.getBlockStartsAt()).format(HH_MM), block.getCourtQuantity(),
                money(block.getBlockUnitPrice()), money(block.getBlockAmount()))).toList();
    }

    private List<HistoryView> history(long bookingId, boolean operator) {
        var events = histories.findByBookingIdOrderByHappenedAtAscIdAsc(bookingId);
        Map<Long, String> names = operator ? reads.operatorNames(bookingId) : java.util.Collections.emptyMap();
        return events.stream().map(h -> history(h,names.get(h.getActorAccountId()))).toList();
    }

    private static HistoryView history(BookingHistory h,String operatorName) {
        return new HistoryView(h.getEventKind(), instant(h.getHappenedAt()), id(h.getActorAccountId()),
                h.getStatusBefore(), h.getStatusAfter(), instant(h.getStartsBefore()), instant(h.getEndsBefore()),
                instant(h.getStartsAfter()), instant(h.getEndsAfter()), money(h.getPriceBefore()),
                money(h.getPriceAfter()), h.getReason(), operatorName);
    }

    static Instant instant(LocalDateTime utc) { return utc == null ? null : utc.toInstant(ZoneOffset.UTC); }

    static String money(BigDecimal value) { return value == null ? null : value.stripTrailingZeros().toPlainString(); }

    static String id(Long value) { return value == null ? null : Long.toString(value); }

    private static String mask(String phone) {
        if (phone == null || phone.length() < 4) return phone;
        return "*".repeat(phone.length() - 3) + phone.substring(phone.length() - 3);
    }
}
