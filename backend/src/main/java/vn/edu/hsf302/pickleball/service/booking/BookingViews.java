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
import org.springframework.jdbc.core.JdbcTemplate;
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

    private final JdbcTemplate sql;
    private final BookingHistoryRepository histories;
    private final BookingPriceBlockRepository blocks;
    private final OrderBookingPort orders;

    BookingViews(JdbcTemplate sql, BookingHistoryRepository histories, BookingPriceBlockRepository blocks,
                 OrderBookingPort orders) {
        this.sql = sql;
        this.histories = histories;
        this.blocks = blocks;
        this.orders = orders;
    }

    private record Contact(long id, String name, String phone) {}

    private Map<Long, Contact> contacts(List<Booking> bookings, Actor viewer) {
        if (viewer == null || !("admin".equals(viewer.role()) || "staff".equals(viewer.role()))) return Map.of();
        var ids = bookings.stream().map(Booking::getCustomerAccountId).filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) return Map.of();
        var query = new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(sql);
        var rows = query.query("""
                SELECT account_id, display_name, phone_normalized FROM dbo.account WHERE account_id IN (:ids)
                """, Map.of("ids", ids), (r, i) -> new Contact(r.getLong(1), r.getString(2), r.getString(3)));
        return rows.stream().collect(java.util.stream.Collectors.toMap(Contact::id, c -> c));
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
        // Checkout releases all final courts together. Older releases belong to replacements or reschedules.
        var shown = sql.query("""
                WITH ranked AS (
                    SELECT court_id, allocation_status, hold_expires_at,
                           ROW_NUMBER() OVER (PARTITION BY allocation_status ORDER BY released_at DESC, allocation_id DESC) AS seq
                    FROM dbo.court_allocation WHERE booking_id = ?
                )
                SELECT a.court_id, c.court_code, a.allocation_status, a.hold_expires_at
                FROM ranked a JOIN dbo.court c ON c.court_id = a.court_id
                WHERE a.allocation_status IN ('held', 'allocated', 'in_use')
                   OR (a.allocation_status = 'released' AND a.seq <= ?)
                ORDER BY c.court_code
                """, (r, i) -> new Allocation(r.getLong(1), r.getString(2), r.getString(3),
                r.getTimestamp(4) == null ? null : r.getTimestamp(4).toLocalDateTime()), b.getId(),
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
        String seriesId = b.getOccurrenceId() == null ? null : sql.queryForList("""
                SELECT CAST(s.series_id AS varchar(20)) FROM dbo.recurring_occurrence o
                JOIN dbo.recurring_slot s ON s.slot_id = o.slot_id WHERE o.occurrence_id = ?
                """, String.class, b.getOccurrenceId()).stream().findFirst().orElse(null);
        var now = LocalDateTime.now(ZoneOffset.UTC);
        return new BookingView(Long.toString(b.getId()), Long.toString(b.getBranchId()), name("branch", b.getBranchId()),
                Long.toString(b.getCourtTypeId()), name("court_type", b.getCourtTypeId()), b.getRequestedCourtCount(),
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
                detail && order.isPresent() ? priceSummary(b.getId()) : null,
                detail ? coachSessions(b.getId()) : null, detail ? payments(b.getId()) : null,
                operator && b.getStatus()==BookingStatus.CHECKED_IN ? outstandingRentals(b.getId()) : null);
    }

    private Integer outstandingRentals(long bookingId) {
        return sql.queryForObject("""
                SELECT COALESCE(SUM(i.quantity-COALESCE(i.returned_quantity,0)),0)
                FROM dbo.orders o JOIN dbo.order_item i ON i.order_id=o.order_id
                WHERE o.booking_id=? AND o.order_status<>'cancelled' AND i.item_kind='rental'
                  AND i.fulfillment_status IN ('fulfilled','partially_returned')
                """,Integer.class,bookingId);
    }

    List<CoachSessionView> coachSessions(long bookingId) {
        return sql.query("""
                SELECT r.coach_reservation_id, r.coach_id, c.name, c.bio, c.specialization, c.experience_years,
                       r.hourly_price_snapshot, r.starts_at, r.ends_at, r.reservation_status, r.confirmed_fee, r.ended_at,
                       CASE WHEN EXISTS (SELECT 1 FROM dbo.order_item i JOIN dbo.orders o ON o.order_id=i.order_id
                           WHERE i.coach_reservation_id=r.coach_reservation_id AND i.fulfillment_status<>'cancelled'
                           AND (o.order_status IN ('collected','completed')
                               OR EXISTS (SELECT 1 FROM dbo.payment_attempt p WHERE p.order_id=o.order_id)
                               OR EXISTS (SELECT 1 FROM dbo.order_collection oc WHERE oc.order_id=o.order_id)))
                       THEN 1 ELSE 0 END
                FROM dbo.coach_reservation r JOIN dbo.coach c ON c.coach_id=r.coach_id
                WHERE r.booking_id=? AND r.reservation_status IN ('held','confirmed','completed','cancelled','expired')
                ORDER BY r.starts_at, r.coach_reservation_id
                """, (r,i) -> new CoachSessionView(r.getString(1), r.getString(2), r.getString(3), r.getString(4),
                r.getString(5), r.getObject(6,Integer.class), money(r.getBigDecimal(7)),
                instant(r.getTimestamp(8).toLocalDateTime()), instant(r.getTimestamp(9).toLocalDateTime()),
                r.getString(10), money(r.getBigDecimal(11)),
                r.getTimestamp(12)==null ? null : instant(r.getTimestamp(12).toLocalDateTime()),r.getBoolean(13)), bookingId);
    }

    List<PaymentView> payments(long bookingId) {
        // Show only posted receipts and their internal identifiers, never gateway payloads.
        return sql.query("""
                SELECT o.order_id, f.financial_transaction_id,
                       CASE WHEN f.provider_scope LIKE 'vnpay%' THEN 'vnpay'
                            WHEN f.provider_scope LIKE 'zalopay%' THEN 'zalopay'
                            ELSE a.channel END, oc.credited_at, f.amount_observed
                FROM dbo.orders o JOIN dbo.order_collection oc ON oc.order_id=o.order_id
                JOIN dbo.financial_transaction f ON f.financial_transaction_id=oc.financial_transaction_id
                LEFT JOIN dbo.payment_attempt a ON a.payment_attempt_id=f.payment_attempt_id
                WHERE o.booking_id=? AND f.flow_kind='receipt' AND f.verification_status='verified' AND f.amount_observed>0
                ORDER BY oc.credited_at, o.order_id
                """, (r,i) -> new PaymentView(r.getString(1), r.getString(2), r.getString(3),
                instant(r.getTimestamp(4).toLocalDateTime()), money(r.getBigDecimal(5))), bookingId);
    }

    private PriceSummary priceSummary(long bookingId) {
        // Aggregate each order once so joining multiple items never multiplies the amount due.
        return sql.query("""
                WITH charges AS (
                    SELECT o.order_id, o.amount_due,
                        SUM(CASE WHEN i.item_kind = 'court_fee' THEN i.line_amount ELSE 0 END) AS courts,
                        SUM(CASE WHEN i.item_kind = 'coach_fee' THEN i.line_amount ELSE 0 END) AS coaches,
                        SUM(CASE WHEN i.item_kind = 'rental' THEN i.line_amount ELSE 0 END) AS rentals,
                        SUM(CASE WHEN i.item_kind = 'sale' THEN i.line_amount ELSE 0 END) AS sales
                    FROM dbo.orders o
                    LEFT JOIN dbo.order_item i ON i.order_id = o.order_id AND i.fulfillment_status <> 'cancelled'
                    WHERE o.booking_id = ? AND o.order_kind IN ('principal','additional')
                      AND o.order_status <> 'cancelled'
                    GROUP BY o.order_id, o.amount_due
                )
                SELECT SUM(courts), SUM(coaches), SUM(rentals), SUM(sales),
                       COALESCE(SUM(v.discount_snapshot), 0), SUM(c.amount_due)
                FROM charges c
                OUTER APPLY (
                    SELECT SUM(voucher.discount_snapshot) AS discount_snapshot
                    FROM dbo.voucher_usage u JOIN dbo.voucher voucher ON voucher.voucher_id = u.voucher_id
                    WHERE u.order_id = c.order_id AND u.usage_status IN ('held','used','restored')
                ) v
                HAVING COUNT(*) > 0
                """, (row, index) -> new PriceSummary(money(row.getBigDecimal(1)), money(row.getBigDecimal(2)),
                money(row.getBigDecimal(3)), money(row.getBigDecimal(4)), money(row.getBigDecimal(5)),
                money(row.getBigDecimal(6))), bookingId).stream().findFirst().orElse(null);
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
        var names = new java.util.HashMap<Long,String>();
        if (operator) {
            sql.query("""
                    SELECT DISTINCT a.account_id,a.display_name FROM dbo.booking_history h
                    JOIN dbo.account a ON a.account_id=h.actor_account_id
                    WHERE h.booking_id=? AND a.role IN ('admin','staff')
                    """, (org.springframework.jdbc.core.RowCallbackHandler) row -> {
                        names.put(row.getLong(1),row.getString(2));
                    },bookingId);
        }
        return events.stream().map(h -> history(h,names.get(h.getActorAccountId()))).toList();
    }

    private static HistoryView history(BookingHistory h,String operatorName) {
        return new HistoryView(h.getEventKind(), instant(h.getHappenedAt()), id(h.getActorAccountId()),
                h.getStatusBefore(), h.getStatusAfter(), instant(h.getStartsBefore()), instant(h.getEndsBefore()),
                instant(h.getStartsAfter()), instant(h.getEndsAfter()), money(h.getPriceBefore()),
                money(h.getPriceAfter()), h.getReason(), operatorName);
    }

    String name(String table, long id) {
        String column = "branch".equals(table) ? "branch_id" : "court_type_id";
        return sql.queryForList("SELECT name FROM dbo." + table + " WHERE " + column + " = ?", String.class, id)
                .stream().findFirst().orElse(null);
    }

    static Instant instant(LocalDateTime utc) { return utc == null ? null : utc.toInstant(ZoneOffset.UTC); }

    static String money(BigDecimal value) { return value == null ? null : value.stripTrailingZeros().toPlainString(); }

    static String id(Long value) { return value == null ? null : Long.toString(value); }

    private static String mask(String phone) {
        if (phone == null || phone.length() < 4) return phone;
        return "*".repeat(phone.length() - 3) + phone.substring(phone.length() - 3);
    }

    private record Allocation(long courtId, String courtCode, String status, LocalDateTime holdExpiresAt) {}
}
