package vn.edu.hsf302.pickleball.service;

import static vn.edu.hsf302.pickleball.support.BookingValidation.courtCount;
import static vn.edu.hsf302.pickleball.support.VenueValidation.bookableThrough;
import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import static vn.edu.hsf302.pickleball.support.VenueValidation.scope;
import static vn.edu.hsf302.pickleball.support.VenueValidation.slot;
import static vn.edu.hsf302.pickleball.support.VenueValidation.text;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.entity.booking.BookingPolicy;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import vn.edu.hsf302.pickleball.support.VenueValidation;

@Service
@Transactional
class VenueOperationsServiceImpl implements VenueOperationsService {
    private final VenueStore store;
    private final VenueConfigurationService configuration;
    private final CourtSchedule schedule;
    private final Pricing pricing;
    private final ObjectProvider<CoachQuoteReader> coaches;

    VenueOperationsServiceImpl(VenueStore store, VenueConfigurationService configuration, CourtSchedule schedule, Pricing pricing,
                    ObjectProvider<CoachQuoteReader> coaches) {
        this.store = store;
        this.configuration = configuration;
        this.schedule = schedule;
        this.pricing = pricing;
        this.coaches = coaches;
    }

    @Override
    public AvailabilityView availability(Actor actor, long branchId, long typeId, VenueSlot slot, int count, String coachId,
                                  String coachStart, String coachEnd) {
        return availability(actor, branchId, typeId, slot, count, coachId, coachStart, coachEnd, false);
    }

    @Override
    public AvailabilityView courtCapacity(Actor actor, long branchId, long typeId, VenueSlot slot, int count) {
        return availability(actor, branchId, typeId, slot, count, null, null, null, true);
    }

    private AvailabilityView availability(Actor actor, long branchId, long typeId, VenueSlot slot, int count,
                                          String coachId, String coachStart, String coachEnd, boolean capacityOnly) {
        scope(actor, branchId);
        var branchStatus = store.branch(branchId, false);
        configuration.requireType(typeId);
        courtCount(count);
        if (Duration.between(slot.start(), slot.end()).toMinutes() < 60
                || !PricingServiceImpl.onBlock(slot.start().toLocalTime()) || !PricingServiceImpl.onBlock(slot.end().toLocalTime())) {
            throw ContractException.validation("Chọn khung giờ từ 60 phút theo mốc 00 hoặc 30.");
        }
        var now = store.now();
        if (!slot.utcStart().isAfter(now)) {
            throw ContractException.validation("Không thể đặt khung giờ đã bắt đầu hoặc đã qua.");
        }
        if (slot.start().toLocalDate().isAfter(bookableThrough(VenueSlot.local(now).toLocalDate()))) {
            throw ContractException.validation("Chỉ có thể tra cứu khung giờ trong vòng 30 ngày tới.");
        }
        if (capacityOnly && !"active".equals(branchStatus)) {
            throw ContractException.stateConflict("Chi nhánh này đang ngừng hoạt động.");
        }
        if ("active".equals(branchStatus) && !VenueStore.covers(store.hours(branchId), slot)) {
            throw ContractException.validation("Khoảng yêu cầu nằm ngoài giờ hoạt động.");
        }
        boolean hasCoach = coachId != null || coachStart != null || coachEnd != null;
        VenueSlot coachSlot = null;
        CoachQuoteReader coachReader = null;
        long requestedCoach = 0;
        if (hasCoach) {
            if (coachId == null || coachStart == null || coachEnd == null) {
                throw ContractException.validation("Chọn HLV và nhập đủ giờ bắt đầu, kết thúc thuê.");
            }
            requestedCoach = id(coachId);
            coachSlot = slot(slot.start().toLocalDate(), coachStart, coachEnd);
            if (coachSlot.start().isBefore(slot.start()) || coachSlot.end().isAfter(slot.end())) {
                throw ContractException.validation("Khung giờ thuê HLV phải nằm trọn trong giờ đặt sân.");
            }
            if (Duration.between(coachSlot.start(), coachSlot.end()).toMinutes() < 60) {
                throw ContractException.validation("Thời gian thuê HLV tối thiểu 60 phút.");
            }
            if (!PricingServiceImpl.onBlock(coachSlot.start().toLocalTime())
                    || !PricingServiceImpl.onBlock(coachSlot.end().toLocalTime())) {
                throw ContractException.validation("Giờ thuê HLV phải ở mốc phút 00 hoặc 30.");
            }
            coachReader = coaches.getIfAvailable();
            if (coachReader == null) throw ContractException.temporarilyUnavailable();
        }
        var availability = schedule.availability(branchId, typeId, slot);
        boolean courtsAvailable = availability.count() >= count;
        QuoteView quote = null;
        Boolean coachAvailable = null;
        String coachUnavailableReason = null;
        if (courtsAvailable && !capacityOnly) {
            var court = pricing.quote(branchId, typeId, slot, count);
            var blocks = court.blocks().stream().map(block -> new PriceBlockView(
                    block.startsAt().toLocalTime().toString(),
                    block.startsAt().plusMinutes(30).toLocalTime().toString(),
                    block.courtCount(), block.unitPrice().toPlainString(), block.amount().toPlainString())).toList();
            if (hasCoach) {
                var coach = coachReader.quote(branchId, requestedCoach, coachSlot);
                coachAvailable = coach.available();
                coachUnavailableReason = coach.unavailableReason();
                if (coach.available()) {
                    quote = new QuoteView(court.total().toPlainString(), coach.fee().toPlainString(),
                            court.total().add(coach.fee()).toPlainString(), court.currency(), blocks);
                }
            } else {
                quote = new QuoteView(court.total().toPlainString(), null, court.total().toPlainString(), court.currency(), blocks);
            }
        }
        return new AvailabilityView(Long.toString(branchId), Long.toString(typeId),
                courtsAvailable && !Boolean.FALSE.equals(coachAvailable), availability.count(),
                BookingPolicy.MAX_COURTS_PER_BOOKING, quote, coachAvailable, coachUnavailableReason,
                availability.checkedAtUtc().toInstant(ZoneOffset.UTC));
    }

    @Override
    @Transactional(readOnly = true)
    public DayAvailability dayAvailability(Actor actor, long branchId, long typeId, LocalDate date, int durationMinutes) {
        scope(actor, branchId);
        if (!"active".equals(store.branch(branchId, false))) {
            throw ContractException.stateConflict("Chi nhánh này đang ngừng hoạt động.");
        }
        configuration.requireType(typeId);
        int step = BookingPolicy.SLOT_MINUTES;
        int minutesPerDay = 24 * 60;
        if (durationMinutes < BookingPolicy.MIN_DURATION_MINUTES || durationMinutes > minutesPerDay - step
                || durationMinutes % step != 0) {
            throw ContractException.validation("Chọn thời lượng từ 60 phút, theo bội số 30 và không qua ngày.");
        }
        var now = store.now();
        var today = VenueSlot.local(now).toLocalDate();
        if (date.isBefore(today) || date.isAfter(bookableThrough(today))) {
            throw ContractException.validation("Chỉ có thể tra cứu từ hôm nay đến hết 30 ngày tới.");
        }
        var hours = store.hours(branchId).stream()
                .filter(hour -> hour.isoWeekday() == date.getDayOfWeek().getValue()).toList();
        var hourViews = hours.stream()
                .map(hour -> new Hour(hour.isoWeekday(), hour.openTime().toString(), hour.closeTime().toString())).toList();
        var sampledAt = now.toInstant(ZoneOffset.UTC);
        if (hours.isEmpty()) return new DayAvailability(hourViews, List.of(), sampledAt);

        var dayStart = date.atStartOfDay();
        var utcDayStart = dayStart.atZone(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        int totalCourts = store.courtIds(branchId, typeId).size();
        var busy = store.sql().query("""
                SELECT a.court_id,a.starts_at,a.ends_at FROM dbo.court_allocation a
                JOIN dbo.court c ON c.court_id=a.court_id
                WHERE c.branch_id=? AND c.court_type_id=? AND c.court_status='active'
                  AND a.starts_at<? AND a.ends_at>? AND
                """ + VenueStore.EFFECTIVE, (row, index) -> new BusyCourt(row.getLong(1),
                VenueStore.dateTime(row, 2), VenueStore.dateTime(row, 3)),
                branchId, typeId, utcDayStart.plusDays(1), utcDayStart, now);
        var starts = new ArrayList<DailyStart>();
        for (int minute = 0; minute + durationMinutes < minutesPerDay; minute += step) {
            var candidate = new VenueSlot(dayStart.plusMinutes(minute), dayStart.plusMinutes(minute + durationMinutes));
            if (!VenueStore.covers(hours, candidate)) continue;
            var startUtc = candidate.utcStart();
            if (!startUtc.isAfter(now)) {
                starts.add(new DailyStart(candidate, 0, true));
                continue;
            }
            var endUtc = candidate.utcEnd();
            long busyCourts = busy.stream().filter(row -> row.start().isBefore(endUtc) && row.end().isAfter(startUtc))
                    .map(BusyCourt::courtId).distinct().count();
            starts.add(new DailyStart(candidate, Math.max(0, totalCourts - (int) busyCourts), false));
        }
        var prices = pricing.quotesForDay(branchId, typeId, date, starts.stream()
                .filter(start -> start.count() > 0).map(DailyStart::slot).toList());
        var options = starts.stream().map(start -> {
            var slot = start.slot();
            var price = prices.get(slot);
            String status = start.past() ? "past" : start.count() == 0 ? "busy" : price == null ? "unpriced" : "available";
            return new StartOption(slot.start().toLocalTime().toString(), slot.end().toLocalTime().toString(),
                    start.count(), status, price == null ? null : price.total().toPlainString());
        }).toList();
        return new DayAvailability(hourViews, options, sampledAt);
    }

    @Override
    @Transactional(readOnly = true)
    public CourtScheduleView courtSchedule(Actor actor, long branchId, LocalDate date) {
        requireOperator(actor, branchId);
        if (date == null || date.getYear() < 2 || date.getYear() > 9998) {
            throw ContractException.validation("Ngày xem lịch sân không hợp lệ.");
        }
        var branch = VenueStore.required(store.sql().query("""
                SELECT name, operating_status FROM dbo.branch WITH (HOLDLOCK) WHERE branch_id=?
                """, (row, index) -> new ScheduleBranch(row.getString(1), row.getString(2)), branchId));
        var start = date.atStartOfDay(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        var end = date.plusDays(1).atStartOfDay(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        var courts = store.sql().query("""
                SELECT c.court_id, c.court_code, t.name, c.court_status
                FROM dbo.court c JOIN dbo.court_type t ON t.court_type_id=c.court_type_id
                WHERE c.branch_id=? ORDER BY c.court_code, c.court_id
                """, (row, index) -> new ScheduleCourt(row.getString(1), row.getString(2), row.getString(3),
                row.getString(4)), branchId);
        var hours = store.hours(branchId).stream().filter(hour -> hour.isoWeekday() == date.getDayOfWeek().getValue())
                .map(hour -> new Hour(hour.isoWeekday(), hour.openTime().toString(), hour.closeTime().toString())).toList();
        var checkedAt = store.now();
        var allocations = store.sql().query("""
                SELECT a.allocation_id, a.court_id, a.starts_at, a.ends_at, a.allocation_status, a.hold_expires_at,
                       a.booking_id, m.reason, a.match_tournament_id, a.match_no
                FROM dbo.court_allocation a
                JOIN dbo.court c ON c.court_id=a.court_id
                LEFT JOIN dbo.booking b ON b.booking_id=a.booking_id
                LEFT JOIN dbo.maintenance m ON m.maintenance_id=a.maintenance_id
                LEFT JOIN dbo.tournament_matches tm
                    ON tm.tournament_id=a.match_tournament_id AND tm.match_no=a.match_no
                LEFT JOIN dbo.tournament t ON t.tournament_id=a.match_tournament_id
                WHERE c.branch_id=? AND a.starts_at<? AND a.ends_at>? AND
                """ + VenueStore.EFFECTIVE + """
                  AND (a.booking_id IS NULL OR b.booking_status NOT IN ('cancelled','expired','rejected','no_show'))
                  AND (a.maintenance_id IS NULL OR m.maintenance_status<>'cancelled')
                  AND (a.match_tournament_id IS NULL OR (tm.match_status<>'cancelled' AND t.tournament_status<>'cancelled'))
                ORDER BY a.court_id, a.starts_at, a.allocation_id
                """, (row, index) -> new ScheduleAllocation(row.getString(1), row.getString(2), instant(row, 3),
                instant(row, 4), row.getString(5), instant(row, 6), row.getString(7), row.getString(8),
                row.getString(9), row.getObject(10, Integer.class)), branchId, end, start, checkedAt);
        return new CourtScheduleView(branch.name(), branch.status(), start.toInstant(ZoneOffset.UTC),
                checkedAt.toInstant(ZoneOffset.UTC), hours, courts, allocations);
    }

    @Override
    public PageView<MaintenanceView> maintenance(Actor actor, long branchId, PageQuery page) {
        requireOperator(actor, branchId);
        store.branch(branchId, false);
        var entries = store.page(page, "m.maintenance_id, m.maintenance_status", """
                dbo.maintenance m WHERE EXISTS (
                    SELECT 1 FROM dbo.court_allocation a JOIN dbo.court c ON c.court_id=a.court_id
                    WHERE a.maintenance_id=m.maintenance_id AND c.branch_id=?)
                """, "m.maintenance_id", (r,i) -> new MaintenanceRow(r.getLong(1), r.getString(2)), branchId);
        var views = entries.items().stream().map(entry -> {
            var courts = store.sql().query("""
                    SELECT a.court_id,a.starts_at,a.ends_at FROM dbo.court_allocation a
                    JOIN dbo.court c ON c.court_id=a.court_id
                    WHERE a.maintenance_id=? AND c.branch_id=? ORDER BY a.court_id
                    """, VenueOperationsServiceImpl::allocation, entry.id(), branchId);
            var first = courts.getFirst();
            return new MaintenanceView(Long.toString(entry.id()), courts.stream().map(Interval::courtId).toList(),
                    first.start(), first.end(), entry.status());
        }).toList();
        return new PageView<>(views, entries.page(), entries.size(), entries.totalItems());
    }

    @Override
    public MaintenanceView scheduleMaintenance(Actor actor, long branchId, MaintenanceRequest request) {
        requireOperator(actor, branchId);
        if (request.courtIds() == null || request.courtIds().isEmpty()) {
            throw ContractException.validation("Cần chọn ít nhất một sân.");
        }
        var courts = request.courtIds().stream().map(VenueValidation::id).toList();
        if (new HashSet<>(courts).size() != courts.size()) {
            throw ContractException.validation("Danh sách sân không được lặp.");
        }
        var period = slot(request.date(), request.startTime(), request.endTime());
        var reason = text(request.reason(), 1000);
        var selection = new CourtSchedule.SpecificCourts(courts);
        var decision = schedule.lock(branchId, List.of(selection));
        long id = store.sql().queryForObject("""
                INSERT dbo.maintenance (reason,maintenance_status,created_by_account_id)
                OUTPUT INSERTED.maintenance_id VALUES (?,'scheduled',?)
                """, Long.class, reason, actor.accountId());
        schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(period,
                new CourtSchedule.Maintenance(id), selection)));
        return new MaintenanceView(Long.toString(id), courts.stream().sorted().map(String::valueOf).toList(),
                period.utcStart().toInstant(ZoneOffset.UTC), period.utcEnd().toInstant(ZoneOffset.UTC), "scheduled");
    }

    private static Interval allocation(ResultSet row, int index) throws SQLException {
        return new Interval(row.getString(1), VenueStore.dateTime(row, 2).toInstant(ZoneOffset.UTC),
                VenueStore.dateTime(row, 3).toInstant(ZoneOffset.UTC));
    }

    private static Instant instant(ResultSet row, int column) throws SQLException {
        var value = row.getTimestamp(column);
        return value == null ? null : value.toLocalDateTime().toInstant(ZoneOffset.UTC);
    }

    private record ScheduleBranch(String name, String status) {}
    private record BusyCourt(long courtId, LocalDateTime start, LocalDateTime end) {}
    private record DailyStart(VenueSlot slot, int count, boolean past) {}
    private record MaintenanceRow(long id, String status) {}
    private record Interval(String courtId, java.time.Instant start, java.time.Instant end) {}
}
