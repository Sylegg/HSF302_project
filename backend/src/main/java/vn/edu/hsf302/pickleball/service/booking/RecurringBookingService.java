package vn.edu.hsf302.pickleball.service.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.bookableThrough;
import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import static vn.edu.hsf302.pickleball.support.VenueValidation.scope;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.entity.booking.BookingPolicy;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;
import vn.edu.hsf302.pickleball.entity.booking.CollectionMode;
import vn.edu.hsf302.pickleball.entity.booking.OccurrenceStatus;
import vn.edu.hsf302.pickleball.entity.booking.RecurringOccurrence;
import vn.edu.hsf302.pickleball.entity.booking.RecurringSeries;
import vn.edu.hsf302.pickleball.entity.booking.RecurringSlot;
import vn.edu.hsf302.pickleball.entity.booking.SeriesStatus;
import vn.edu.hsf302.pickleball.entity.booking.SourceKind;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.booking.BookingRepository;
import vn.edu.hsf302.pickleball.repository.booking.RecurringOccurrenceRepository;
import vn.edu.hsf302.pickleball.repository.booking.RecurringSeriesRepository;
import vn.edu.hsf302.pickleball.repository.booking.RecurringSlotRepository;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import vn.edu.hsf302.pickleball.service.BookingRequestGuard;
import vn.edu.hsf302.pickleball.service.CourtSchedule;
import vn.edu.hsf302.pickleball.service.Pricing;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.support.BookingValidation;

/**
 * UC-017: weekly recurring bookings (BR-006, BR-033, BR-034, BR-038).
 *
 * <ul>
 *   <li>A series spans at most 1 month, has one or more weekly slots (30-minute boundaries, ≥ 60 minutes),
 *       one court type and a court quantity.</li>
 *   <li>Each session has a fixed identity (slot + original date + original times); a cancelled or moved
 *       session is never generated again.</li>
 *   <li>Each confirmed session creates exactly one Booking and one Order, collected at the venue.</li>
 *   <li>No partial result: if any kept session cannot be allocated the whole series rolls back, except the
 *       sessions the customer explicitly omitted in the preview.</li>
 * </ul>
 */
@Service
public class RecurringBookingService {
    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DMY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final RecurringSeriesRepository seriesRepository;
    private final RecurringSlotRepository slots;
    private final RecurringOccurrenceRepository occurrences;
    private final BookingRepository bookings;
    private final BookingService bookingService;
    private final BookingRequestGuard guard;
    private final CourtSchedule schedule;
    private final Pricing pricing;
    private final OrderBookingPort orders;
    private final VenueStore store;
    private final JdbcTemplate sql;
    private final BookingViews views;

    RecurringBookingService(RecurringSeriesRepository seriesRepository, RecurringSlotRepository slots,
                            RecurringOccurrenceRepository occurrences, BookingRepository bookings,
                            BookingService bookingService, BookingRequestGuard guard, CourtSchedule schedule,
                            Pricing pricing, OrderBookingPort orders, VenueStore store, JdbcTemplate sql,
                            BookingViews views) {
        this.seriesRepository = seriesRepository;
        this.slots = slots;
        this.occurrences = occurrences;
        this.bookings = bookings;
        this.bookingService = bookingService;
        this.guard = guard;
        this.schedule = schedule;
        this.pricing = pricing;
        this.orders = orders;
        this.store = store;
        this.sql = sql;
        this.views = views;
    }

    // =============================================================================================
    // 1. prepareSeries — validate and expand the weekly pattern (no database writes)
    // =============================================================================================

    public Plan prepare(Actor actor, RecurringRequest request) {
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu.");
        long branchId = id(request.branchId());
        if (!"customer".equals(actor.role())) requireOperator(actor, branchId);
        long typeId = id(request.courtTypeId());
        int count = BookingValidation.courtCount(request.courtCount());
        if (request.periodStart() == null || request.periodEnd() == null) {
            throw ContractException.invalidRequest("Cần ngày bắt đầu và kết thúc (yyyy-MM-dd).");
        }
        if (request.periodEnd().isBefore(request.periodStart())) {
            throw ContractException.validation("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.");
        }
        if (request.periodEnd().isAfter(request.periodStart().plusMonths(BookingPolicy.MAX_SERIES_MONTHS))) {
            throw ContractException.validation("Một chuỗi lịch cố định tối đa 1 tháng.");
        }
        if (request.weeklySlots() == null || request.weeklySlots().isEmpty()) {
            throw ContractException.validation("Cần ít nhất một khung giờ trong tuần.");
        }
        if (request.weeklySlots().size() > 14) throw ContractException.validation("Tối đa 14 khung giờ mỗi tuần.");
        var weekly = new ArrayList<Weekly>();
        for (var slot : request.weeklySlots()) {
            if (slot == null || slot.isoWeekday() == null) throw ContractException.invalidRequest("Cần thứ trong tuần.");
            if (slot.isoWeekday() < 1 || slot.isoWeekday() > 7) {
                throw ContractException.validation("Thứ trong tuần phải từ 1 (Thứ Hai) đến 7 (Chủ nhật).");
            }
            var parsed = BookingValidation.playSlot(LocalDate.of(2000, 1, 3), slot.startTime(), slot.endTime());
            weekly.add(new Weekly(slot.isoWeekday(), parsed.start().toLocalTime(), parsed.end().toLocalTime()));
        }
        for (int i = 0; i < weekly.size(); i++) {
            for (int j = i + 1; j < weekly.size(); j++) {
                var a = weekly.get(i);
                var b = weekly.get(j);
                if (a.weekday() == b.weekday() && a.start().isBefore(b.end()) && b.start().isBefore(a.end())) {
                    throw ContractException.validation("Các khung giờ trong cùng một thứ không được chồng nhau.");
                }
            }
        }
        weekly.sort(Comparator.comparingInt(Weekly::weekday).thenComparing(Weekly::start));
        LocalDateTime nowLocal = VenueSlot.local(store.now());
        if (request.periodStart().isBefore(nowLocal.toLocalDate())) {
            throw ContractException.validation("Ngày bắt đầu không được ở quá khứ.");
        }
        var sessions = new ArrayList<Session>();
        for (var day = request.periodStart(); !day.isAfter(request.periodEnd()); day = day.plusDays(1)) {
            for (var slot : weekly) {
                if (slot.weekday() != day.getDayOfWeek().getValue()) continue;
                if (!day.atTime(slot.start()).isAfter(nowLocal)) continue; // sessions already started are skipped
                sessions.add(new Session(slot, day, slot.start(), slot.end()));
            }
        }
        if (sessions.isEmpty()) throw ContractException.validation("Khoảng thời gian không có buổi nào trong tương lai.");
        return new Plan(branchId, typeId, count, request.periodStart(), request.periodEnd(), List.copyOf(weekly),
                List.copyOf(sessions));
    }

    // =============================================================================================
    // 2. previewSeries — read only, no long locks. Not transactional on purpose: a pricing error of one
    //    session must not mark a shared transaction rollback-only.
    // =============================================================================================

    public SeriesPreview preview(Actor actor, RecurringRequest request) {
        var plan = prepare(actor, request);
        requireType(plan.typeId());
        var hours = store.hours(plan.branchId());
        String branchStatus = store.branch(plan.branchId(), false);
        var now = VenueSlot.local(store.now());
        var latestDate = bookableThrough(now.toLocalDate());
        var reserved = new ArrayList<>(plan.sessions().stream().map(Session::venueSlot).toList());
        var rows = new ArrayList<PreviewOccurrence>();
        BigDecimal total = BigDecimal.ZERO;
        int available = 0;
        for (var session : plan.sessions()) {
            var slot = session.venueSlot();
            var view = slot(session.date(), session.start(), session.end());
            String code = null;
            String message = null;
            String quote = null;
            if (session.date().isAfter(latestDate)) {
                code = "OUTSIDE_WINDOW";
                message = "Buổi này vượt cửa sổ đặt trước 30 ngày.";
            } else if (!"active".equals(branchStatus)) {
                code = "BRANCH_INACTIVE";
                message = "Chi nhánh đang tạm ngưng hoạt động.";
            } else if (!VenueStore.covers(hours, slot)) {
                code = "OUT_OF_HOURS";
                message = "Ngoài giờ hoạt động của chi nhánh.";
            } else if (schedule.availability(plan.branchId(), plan.typeId(), slot).count() < plan.count()) {
                code = "COURT_UNAVAILABLE";
                message = "Không đủ " + plan.count() + " sân trống.";
            } else {
                try {
                    var priced = pricing.quote(plan.branchId(), plan.typeId(), slot, plan.count());
                    quote = BookingViews.money(priced.total());
                    total = total.add(priced.total());
                    available++;
                } catch (ContractException ex) {
                    code = "NO_PRICE";
                    message = ex.getMessage();
                }
            }
            Suggestion alternative = null;
            if (code != null && !"OUTSIDE_WINDOW".equals(code) && "active".equals(branchStatus)) {
                alternative = suggest(plan, session, hours, now, reserved);
                if (alternative != null) reserved.add(alternative.slot());
            }
            Slot proposed = alternative == null ? null : slot(session.date(),
                    alternative.slot().start().toLocalTime(), alternative.slot().end().toLocalTime());
            rows.add(new PreviewOccurrence(view, proposed, code == null, quote, code, message,
                    alternative == null ? null : alternative.quote()));
        }
        return new SeriesPreview(rows, available, rows.size() - available, BookingViews.money(total), "VND");
    }

    private Suggestion suggest(Plan plan, Session session, List<VenueStore.Hours> hours, LocalDateTime now,
                               List<VenueSlot> reserved) {
        boolean opensThatDay = hours.stream().anyMatch(hour -> hour.isoWeekday() == session.weekly().weekday());
        if (!opensThatDay) return null;
        var original = session.date().atTime(session.start());
        var duration = Session.length(session);
        for (int offset = BookingPolicy.SLOT_MINUTES; offset < 24 * 60; offset += BookingPolicy.SLOT_MINUTES) {
            for (var start : List.of(original.plusMinutes(offset), original.minusMinutes(offset))) {
                var end = start.plus(duration);
                if (!start.toLocalDate().equals(session.date()) || !end.toLocalDate().equals(session.date())
                        || !start.isAfter(now) || reserved.stream().anyMatch(row ->
                                start.isBefore(row.end()) && row.start().isBefore(end))) continue;
                var candidate = new VenueSlot(start, end);
                if (!VenueStore.covers(hours, candidate)
                        || schedule.availability(plan.branchId(), plan.typeId(), candidate).count() < plan.count()) continue;
                try {
                    var price = pricing.quote(plan.branchId(), plan.typeId(), candidate, plan.count());
                    return new Suggestion(candidate, BookingViews.money(price.total()));
                } catch (ContractException error) {
                    if (!"STATE_CONFLICT".equals(error.code())) throw error;
                    // A free interval with no usable price is not a valid replacement.
                }
            }
        }
        return null;
    }

    // =============================================================================================
    // 3. confirmSeries — one transaction; Branch → Court → Series; all-or-nothing
    // =============================================================================================

    @Transactional
    public SeriesView confirm(Actor actor, RecurringConfirmRequest request) {
        if (!"customer".equals(actor.role())) {
            throw ContractException.forbidden("Chỉ khách hàng xác nhận chuỗi lịch cho chính mình.");
        }
        if (request == null || request.series() == null) throw ContractException.invalidRequest("Thiếu thông tin chuỗi.");
        UUID seriesRequest = BookingValidation.requestId(request.series().bookingRequestId());
        var plan = prepare(actor, request.series());
        scope(actor, plan.branchId());
        requireType(plan.typeId());

        // Apply the customer's choices from the preview.
        Map<String, OccurrenceChoice> choices = new HashMap<>();
        if (request.choices() != null) {
            for (var choice : request.choices()) {
                if (choice == null || choice.originalDate() == null) throw ContractException.invalidRequest("Lựa chọn buổi không hợp lệ.");
                String key = key(choice.originalDate(), choice.originalStartTime(), choice.originalEndTime());
                if (plan.sessions().stream().noneMatch(s -> key(s).equals(key))) {
                    throw ContractException.validation("Lựa chọn tham chiếu buổi không thuộc chuỗi: " + key + ".");
                }
                if (choices.putIfAbsent(key, choice) != null) {
                    throw ContractException.validation("Mỗi buổi chỉ được gửi một lựa chọn.");
                }
            }
        }
        var decided = new ArrayList<Decided>();
        for (var session : plan.sessions()) {
            var choice = choices.get(key(session));
            String action = choice == null || choice.action() == null ? "keep" : choice.action();
            switch (action) {
                case "keep" -> decided.add(new Decided(session, session.venueSlot()));
                case "omit" -> decided.add(new Decided(session, null));
                case "replace" -> {
                    var replacement = choice.replacement();
                    if (replacement == null) throw ContractException.validation("Cần giờ thay thế cho buổi " + key(session) + ".");
                    var actual = BookingValidation.playSlot(replacement.date(), replacement.startTime(), replacement.endTime());
                    if (replacement.date().isBefore(plan.periodStart()) || replacement.date().isAfter(plan.periodEnd())) {
                        throw ContractException.validation("Ngày thay thế phải nằm trong kỳ của chuỗi lịch.");
                    }
                    decided.add(new Decided(session, actual));
                }
                default -> throw ContractException.validation("Hành động chỉ nhận keep, omit hoặc replace.");
            }
        }
        var kept = decided.stream().filter(d -> d.actual() != null).toList();
        if (kept.isEmpty()) throw ContractException.validation("Cần giữ lại ít nhất một buổi.");
        for (int i = 0; i < kept.size(); i++) {
            for (int j = i + 1; j < kept.size(); j++) {
                var a = kept.get(i).actual();
                var b = kept.get(j).actual();
                if (a.start().isBefore(b.end()) && b.start().isBefore(a.end())) {
                    throw ContractException.conflict("INTERNAL_OVERLAP", "Hai buổi trong chuỗi trùng giờ: "
                            + describe(a) + " và " + describe(b) + ".");
                }
            }
        }

        // Idempotency: the first kept session's derived request id identifies the series.
        var firstId = derived(seriesRequest, kept.getFirst().session());
        var existing = bookings.findByBookingRequestId(actor.accountId(), firstId.toString());
        if (existing.isPresent() && existing.get().getOccurrenceId() != null) {
            long seriesId = seriesIdOf(existing.get().getOccurrenceId());
            return view(actor, seriesRepository.findById(seriesId).orElseThrow());
        }

        var selection = new CourtSchedule.ByType(plan.typeId(), plan.count());
        var decision = schedule.lock(plan.branchId(), List.of(selection));
        for (var item : kept) {
            BookingValidation.requireBookable(item.actual(), decision.nowUtc());
        }
        var series = seriesRepository.save(new RecurringSeries(plan.branchId(), plan.typeId(), actor.accountId(),
                plan.periodStart(), plan.periodEnd(), plan.count()));
        Map<Weekly, RecurringSlot> savedSlots = new HashMap<>();
        for (var weekly : plan.weekly()) {
            savedSlots.put(weekly, slots.save(new RecurringSlot(series, weekly.weekday(), weekly.start(), weekly.end())));
        }
        for (var item : decided) {
            var session = item.session();
            var occurrence = occurrences.save(new RecurringOccurrence(savedSlots.get(session.weekly()), session.date(),
                    session.start(), session.end(), item.actual() == null ? OccurrenceStatus.CANCELLED : OccurrenceStatus.SCHEDULED));
            if (item.actual() == null) continue;
            occurrences.flush();
            var draft = new BookingService.Draft(plan.branchId(), plan.typeId(), item.actual(), plan.count(),
                    SourceKind.ONLINE, CollectionMode.AT_VENUE, actor.accountId(), null, null, occurrence.getId());
            try {
                guard.execute(actor.accountId(), derived(seriesRequest, session), draft.payload(),
                        () -> bookingService.insert(actor, draft, decision));
            } catch (ContractException ex) {
                if ("SCHEDULE_CONFLICT".equals(ex.code()) || "STATE_CONFLICT".equals(ex.code())
                        || "VALIDATION_FAILED".equals(ex.code())) {
                    throw ContractException.conflict("SERIES_CONFLICT", "Buổi " + describe(item.actual())
                            + " không thể giữ sân (" + ex.getMessage() + "). Cả chuỗi chưa được tạo; hãy bỏ hoặc đổi giờ buổi này.");
                }
                throw ex;
            }
        }
        return view(actor, series);
    }

    // =============================================================================================
    // 4–6. cancel one session, cancel the series, read
    // =============================================================================================

    @Transactional
    public SeriesView cancelOccurrence(Actor actor, long seriesId, long occurrenceId, CancelRequest request) {
        String reason = BookingValidation.reason(request == null ? null : request.reason());
        var header = seriesRepository.findById(seriesId).orElseThrow(ContractException::notFound);
        requireAccess(actor, header);
        var occurrence = occurrences.findById(occurrenceId).orElseThrow(ContractException::notFound);
        if (!Objects.equals(occurrence.getSlot().getSeries().getId(), seriesId)) throw ContractException.notFound();
        var booking = bookings.findByOccurrenceId(occurrenceId);
        if (booking.isPresent()) {
            var bookingId = booking.get().getId();
            if (booking.get().getStatus() != BookingStatus.CANCELLED) {
                // BookingService.lock re-reads the Booking with an update lock.
                var locked = bookingService.lock(bookingId, List.of());
                bookingService.cancelLocked(actor, locked, reason == null ? "Hủy một buổi của lịch cố định" : reason);
            }
        }
        occurrence.cancel();
        refreshStatus(header);
        return view(actor, header);
    }

    @Transactional
    public SeriesView cancelSeries(Actor actor, long seriesId, CancelRequest request) {
        String reason = BookingValidation.reason(request == null ? null : request.reason());
        var header = seriesRepository.findById(seriesId).orElseThrow(ContractException::notFound);
        requireAccess(actor, header);
        if (header.getStatus() == SeriesStatus.CANCELLED) return view(actor, header);
        // Lock order Court → Series → Booking: take all courts of the type first.
        var decision = schedule.lock(header.getBranchId(),
                List.of(new CourtSchedule.ByType(header.getCourtTypeId(), header.getCourtQuantity())));
        var series = seriesRepository.findByIdForUpdate(seriesId).orElseThrow(ContractException::notFound);
        var now = decision.nowUtc();
        var sessionList = sessions(series);
        var linked = bookings.findByOccurrenceIdIn(sessionList.stream().map(RecurringOccurrence::getId).toList())
                .stream().collect(Collectors.toMap(Booking::getOccurrenceId, Function.identity()));
        for (var occurrence : sessionList) {
            if (occurrence.getStatus() != OccurrenceStatus.SCHEDULED) continue;
            var booking = linked.get(occurrence.getId());
            if (booking == null) {
                occurrence.cancel();
                continue;
            }
            if (booking.canCancel(now)) {
                var locked = bookingService.lock(booking.getId(), List.of());
                bookingService.cancelLocked(actor, locked, reason == null ? "Hủy toàn bộ lịch cố định" : reason);
                occurrence.cancel();
            }
        }
        series.cancel();
        return view(actor, series);
    }

    @Transactional(readOnly = true)
    public SeriesView get(Actor actor, long seriesId) {
        var series = seriesRepository.findById(seriesId).orElseThrow(ContractException::notFound);
        requireAccess(actor, series);
        return view(actor, series);
    }

    @Transactional(readOnly = true)
    public PageView<SeriesView> mine(Actor actor, PageQuery page) {
        if (!"customer".equals(actor.role())) throw ContractException.forbidden("Chỉ dành cho khách hàng.");
        var result = seriesRepository.findByRequestedByAccountId(actor.accountId(),
                PageRequest.of(page.page(), page.size(), Sort.by(Sort.Direction.DESC, "id")));
        return new PageView<>(result.getContent().stream().map(s -> view(actor, s)).toList(),
                page.page(), page.size(), result.getTotalElements());
    }

    @Transactional(readOnly = true)
    public PageView<SeriesView> branch(Actor actor, long branchId, PageQuery page) {
        requireOperator(actor, branchId);
        var result = seriesRepository.findByBranchId(branchId,
                PageRequest.of(page.page(), page.size(), Sort.by(Sort.Direction.DESC, "id")));
        return new PageView<>(result.getContent().stream().map(s -> view(actor, s)).toList(),
                page.page(), page.size(), result.getTotalElements());
    }

    // =============================================================================================
    // helpers
    // =============================================================================================

    private SeriesView view(Actor actor, RecurringSeries series) {
        var slotList = slots.findBySeriesIdOrderByWeekdayAscStartsAtAsc(series.getId());
        var sessionList = sessions(series);
        var linked = sessionList.isEmpty() ? Map.<Long, Booking>of()
                : bookings.findByOccurrenceIdIn(sessionList.stream().map(RecurringOccurrence::getId).toList())
                .stream().collect(Collectors.toMap(Booking::getOccurrenceId, Function.identity()));
        BigDecimal total = BigDecimal.ZERO;
        var rows = new ArrayList<OccurrenceView>();
        for (var occurrence : sessionList) {
            var booking = linked.get(occurrence.getId());
            Slot actual = null;
            String orderId = null;
            boolean paid = false;
            if (booking != null) {
                var start = VenueSlot.local(booking.getStartsAt());
                actual = new Slot(start.toLocalDate(), start.format(HH_MM), VenueSlot.local(booking.getEndsAt()).format(HH_MM));
                var order = orders.find(booking.getId());
                orderId = order.map(o -> Long.toString(o.orderId())).orElse(null);
                paid = order.map(OrderBookingPort.OrderInfo::collected).orElse(false);
                if (booking.getStatus() != BookingStatus.CANCELLED && booking.getConfirmedTotal() != null) {
                    total = total.add(booking.getConfirmedTotal());
                }
            }
            rows.add(new OccurrenceView(Long.toString(occurrence.getId()),
                    slot(occurrence.getOriginalPlayDate(), occurrence.getOriginalStartsAt(), occurrence.getOriginalEndsAt()),
                    occurrence.getStatus().code(), booking == null ? null : Long.toString(booking.getId()),
                    booking == null ? null : booking.getStatus().code(), actual,
                    booking == null ? null : BookingViews.money(booking.getConfirmedTotal()), orderId, paid));
        }
        return new SeriesView(Long.toString(series.getId()), Long.toString(series.getBranchId()),
                views.name("branch", series.getBranchId()), Long.toString(series.getCourtTypeId()),
                views.name("court_type", series.getCourtTypeId()), series.getCourtQuantity(), series.getPeriodStart(),
                series.getPeriodEnd(), series.getStatus().code(), BookingViews.id(series.getRequestedByAccountId()),
                slotList.stream().map(s -> new WeeklySlot(s.getWeekday(), s.getStartsAt().format(HH_MM),
                        s.getEndsAt().format(HH_MM))).toList(), rows, BookingViews.money(total), "VND");
    }

    private List<RecurringOccurrence> sessions(RecurringSeries series) {
        var slotIds = slots.findBySeriesIdOrderByWeekdayAscStartsAtAsc(series.getId()).stream()
                .map(RecurringSlot::getId).toList();
        return slotIds.isEmpty() ? List.of() : occurrences.findBySlotIdInOrderByOriginalPlayDateAscOriginalStartsAtAsc(slotIds);
    }

    /** A series whose sessions are all cancelled becomes cancelled. */
    private void refreshStatus(RecurringSeries series) {
        boolean anyLive = sessions(series).stream().anyMatch(o -> o.getStatus() == OccurrenceStatus.SCHEDULED);
        if (!anyLive && series.getStatus() == SeriesStatus.CONFIRMED) {
            boolean anyCompleted = sessions(series).stream().anyMatch(o -> o.getStatus() == OccurrenceStatus.COMPLETED);
            if (anyCompleted) series.complete(); else series.cancel();
        }
    }

    private void requireAccess(Actor actor, RecurringSeries series) {
        switch (actor.role()) {
            case "customer" -> {
                if (!Objects.equals(series.getRequestedByAccountId(), actor.accountId())) throw ContractException.notFound();
            }
            case "staff" -> scope(actor, series.getBranchId());
            case "admin" -> { }
            default -> throw ContractException.notFound();
        }
    }

    private void requireType(long typeId) {
        if (sql.queryForList("SELECT 1 FROM dbo.court_type WHERE court_type_id = ?", Integer.class, typeId).isEmpty()) {
            throw ContractException.notFound();
        }
    }

    private long seriesIdOf(long occurrenceId) {
        return sql.queryForObject("""
                SELECT s.series_id FROM dbo.recurring_occurrence o JOIN dbo.recurring_slot s ON s.slot_id = o.slot_id
                WHERE o.occurrence_id = ?
                """, Long.class, occurrenceId);
    }

    /** Deterministic per-session request id so a resubmitted series maps to the same Bookings. */
    static UUID derived(UUID seriesRequest, Session session) {
        return UUID.nameUUIDFromBytes((seriesRequest + "|" + key(session)).getBytes(StandardCharsets.UTF_8));
    }

    static String key(Session session) { return key(session.date(), session.start().format(HH_MM), session.end().format(HH_MM)); }

    static String key(LocalDate date, String start, String end) { return date + " " + start + "-" + end; }

    private static Slot slot(LocalDate date, LocalTime start, LocalTime end) {
        return new Slot(date, start.format(HH_MM), end.format(HH_MM));
    }

    private static String describe(VenueSlot slot) {
        return slot.start().toLocalDate().format(DMY) + " " + slot.start().toLocalTime().format(HH_MM) + "–"
                + slot.end().toLocalTime().format(HH_MM);
    }

    // ---- value types ----------------------------------------------------------------------------

    public record Weekly(int weekday, LocalTime start, LocalTime end) {}

    public record Session(Weekly weekly, LocalDate date, LocalTime start, LocalTime end) {
        VenueSlot venueSlot() { return new VenueSlot(date.atTime(start), date.atTime(end)); }
        static Duration length(Session s) { return Duration.between(s.start(), s.end()); }
    }

    public record Plan(long branchId, long typeId, int count, LocalDate periodStart, LocalDate periodEnd,
                       List<Weekly> weekly, List<Session> sessions) {}

    private record Decided(Session session, VenueSlot actual) {}
    private record Suggestion(VenueSlot slot, String quote) {}
}
