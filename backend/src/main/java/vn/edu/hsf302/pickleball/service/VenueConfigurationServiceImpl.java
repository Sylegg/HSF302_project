package vn.edu.hsf302.pickleball.service;

import static vn.edu.hsf302.pickleball.support.VenueValidation.bookableThrough;
import static vn.edu.hsf302.pickleball.support.VenueValidation.choice;
import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.money;
import static vn.edu.hsf302.pickleball.support.VenueValidation.text;
import static vn.edu.hsf302.pickleball.support.VenueValidation.time;

import java.math.BigInteger;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@Service
@Transactional
class VenueConfigurationServiceImpl implements VenueConfigurationService {
    private static final Pattern GENERATED_CODE = Pattern.compile("[Ss][0-9]+");
    private static final DateTimeFormatter LOCAL_DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/uuuu HH:mm");
    private final VenueStore store;

    VenueConfigurationServiceImpl(VenueStore store) { this.store = store; }

    @Override
    public PageView<BranchView> branches(PageQuery page) {
        var rows = store.page(page, "branch_id,name,operating_status,address", "dbo.branch", "branch_id", (r,i) ->
                new BranchView(r.getString(1), r.getString(2), r.getString(3), List.of(), r.getString(4)));
        var withHours = rows.items().stream().map(branch -> new BranchView(branch.branchId(), branch.name(),
                branch.operatingStatus(), hours(Long.parseLong(branch.branchId())), branch.address())).toList();
        return new PageView<>(withHours, rows.page(), rows.size(), rows.totalItems());
    }

    @Override
    public PageView<BranchOption> bookableBranches(Actor actor, PageQuery page) {
        String active = "dbo.branch WHERE operating_status='active'";
        if ("staff".equals(actor.role())) {
            return store.page(page, "branch_id,name", active + " AND branch_id=?", "branch_id",
                    (r,i) -> new BranchOption(r.getString(1), r.getString(2)), actor.staffBranchId());
        }
        return store.page(page, "branch_id,name", active, "branch_id",
                (r,i) -> new BranchOption(r.getString(1), r.getString(2)));
    }

    @Override
    public BranchView saveBranch(Long branchId, BranchRequest request) {
        var name = text(request.name(), 160);
        var status = choice(request.operatingStatus(), "active", "inactive");
        if (branchId == null) {
            branchId = store.sql().queryForObject("""
                    INSERT dbo.branch (name,operating_status) OUTPUT INSERTED.branch_id VALUES (?,?)
                    """, Long.class, name, status);
        } else {
            String before = store.branch(branchId, true);
            if ("active".equals(before) && "inactive".equals(status)) verifyConfiguration(branchId, null);
            store.sql().update("UPDATE dbo.branch SET name=?,operating_status=? WHERE branch_id=?", name, status, branchId);
        }
        if (request.address() != null) {
            String address = request.address().isBlank() ? null : text(request.address(), 300);
            store.sql().update("UPDATE dbo.branch SET address=? WHERE branch_id=?", address, branchId);
        }
        return new BranchView(branchId.toString(), name, status, hours(branchId), address(branchId));
    }

    private String address(long branchId) {
        return store.sql().queryForObject("SELECT address FROM dbo.branch WHERE branch_id=?", String.class, branchId);
    }

    @Override
    public BranchView saveHours(long branchId, HoursRequest request) {
        if (request.slots() == null) throw ContractException.invalidRequest("Cần danh sách giờ hoạt động.");
        var slots = request.slots().stream().map(hour -> {
            if (hour == null) throw ContractException.validation("Khung giờ không hợp lệ.");
            var start = operatingHourBoundary(hour.openTime());
            var end = operatingHourBoundary(hour.closeTime());
            if (hour.isoWeekday() < 1 || hour.isoWeekday() > 7 || !start.isBefore(end)) {
                throw ContractException.validation("Thứ hoặc giờ hoạt động không hợp lệ.");
            }
            return new VenueStore.Hours(hour.isoWeekday(), start, end);
        }).sorted(Comparator.comparingInt(VenueStore.Hours::isoWeekday)
                .thenComparing(VenueStore.Hours::openTime)).toList();
        for (int i = 1; i < slots.size(); i++) {
            var previous = slots.get(i - 1);
            var current = slots.get(i);
            if (previous.isoWeekday() == current.isoWeekday() && previous.closeTime().isAfter(current.openTime())) {
                throw ContractException.validation("Giờ hoạt động không được chồng nhau.");
            }
        }
        var status = store.branch(branchId, true);
        verifyConfiguration(branchId, slots);
        var name = store.sql().queryForObject("SELECT name FROM dbo.branch WHERE branch_id=?", String.class, branchId);
        store.sql().update("DELETE FROM dbo.operating_hours WHERE branch_id=?", branchId);
        for (var row : slots) {
            store.sql().update("INSERT dbo.operating_hours (branch_id,weekday,opens_at,closes_at) VALUES (?,?,?,?)",
                    branchId, row.isoWeekday(), row.openTime(), row.closeTime());
        }
        return new BranchView(Long.toString(branchId), name, status, hours(branchId), address(branchId));
    }

    private static LocalTime operatingHourBoundary(String value) {
        String message = "Giờ mở cửa và giờ đóng cửa phải theo định dạng HH:mm, ở phút 00 hoặc 30.";
        LocalTime boundary;
        try {
            boundary = time(value);
        } catch (ContractException invalidTime) {
            throw ContractException.validation(message);
        }
        if (!PricingServiceImpl.onBlock(boundary)) throw ContractException.validation(message);
        return boundary;
    }

    private List<Hour> hours(long branchId) {
        return store.hours(branchId).stream().map(row ->
                new Hour(row.isoWeekday(), row.openTime().toString(), row.closeTime().toString())).toList();
    }

    private void verifyConfiguration(long branchId, List<VenueStore.Hours> newHours) {
        var ids = store.sql().queryForList("SELECT court_id FROM dbo.court WHERE branch_id=? ORDER BY court_id",
                Long.class, branchId);
        for (long id : ids) store.lockCourt(id, branchId);
        var now = store.now();
        for (long id : ids) {
            var intervals = store.sql().query("""
                    SELECT a.starts_at,a.ends_at,c.court_code,a.booking_id,a.match_tournament_id,a.match_no
                    FROM dbo.court_allocation a JOIN dbo.court c ON c.court_id=a.court_id
                    WHERE a.court_id=? AND a.ends_at>? AND a.maintenance_id IS NULL AND
                    """ + VenueStore.EFFECTIVE + " ORDER BY a.starts_at,a.allocation_id",
                    (r,i) -> new ProtectedAllocation(VenueSlot.local(VenueStore.dateTime(r, 1)),
                            VenueSlot.local(VenueStore.dateTime(r, 2)), r.getString(3), r.getString(4),
                            r.getString(5), r.getString(6)), id, now, now);
            for (var interval : intervals) {
                if (newHours == null) throw ContractException.scheduleConflict();
                if (!interval.start().toLocalDate().equals(interval.end().toLocalDate())
                        || !VenueStore.covers(newHours, new VenueSlot(interval.start(), interval.end()))) {
                    var activity = interval.bookingId() != null ? "Booking #" + interval.bookingId()
                            : "Trận " + interval.matchNo() + " của giải #" + interval.tournamentId();
                    throw ContractException.conflict("SCHEDULE_CONFLICT",
                            "Không thể lưu giờ hoạt động. %s ở sân %s từ %s đến %s bị ảnh hưởng."
                                    .formatted(activity, interval.courtCode(),
                                            LOCAL_DATE_TIME.format(interval.start()), LOCAL_DATE_TIME.format(interval.end())));
                }
            }
        }
    }

    private record ProtectedAllocation(LocalDateTime start, LocalDateTime end, String courtCode,
                                       String bookingId, String tournamentId, String matchNo) {}

    @Override
    public PageView<CourtTypeView> courtTypes(Long branchId, PageQuery page) {
        if (branchId == null) {
            return store.page(page, "court_type_id,name,description", "dbo.court_type", "court_type_id",
                    VenueConfigurationServiceImpl::courtType);
        }
        store.branch(branchId, false);
        return store.page(page, "t.court_type_id,t.name,t.description", """
                dbo.court_type t JOIN dbo.branch b ON b.branch_id=? AND b.operating_status='active'
                WHERE EXISTS (SELECT 1 FROM dbo.court c WHERE c.court_type_id=t.court_type_id
                AND c.branch_id=b.branch_id AND c.court_status='active')
                """, "t.court_type_id", VenueConfigurationServiceImpl::courtType, branchId);
    }

    @Override
    public CourtTypeView saveCourtType(Long typeId, CourtTypeRequest request) {
        var name = text(request.name(), 160);
        var description = request.description() == null ? null : text(request.description(), 1000);
        if (typeId == null) {
            typeId = store.sql().queryForObject("""
                    INSERT dbo.court_type (name,description) OUTPUT INSERTED.court_type_id VALUES (?,?)
                    """, Long.class, name, description);
        } else if (store.sql().update("UPDATE dbo.court_type SET name=?,description=? WHERE court_type_id=?",
                name, description, typeId) == 0) {
            throw ContractException.notFound();
        }
        return new CourtTypeView(typeId.toString(), name, description);
    }

    @Override
    public PageView<CourtView> courts(long branchId, PageQuery page) {
        store.branch(branchId, false);
        return store.page(page, "court_id,branch_id,court_type_id,court_code,court_status",
                "dbo.court WHERE branch_id=?", "court_id",
                (r,i) -> new CourtView(r.getString(1), r.getString(2), r.getString(3), r.getString(4), r.getString(5)),
                branchId);
    }

    @Override
    public CourtView saveCourt(long branchId, Long courtId, CourtRequest request) {
        var typeId = id(request.courtTypeId());
        boolean create = courtId == null;
        var status = create && request.courtStatus() == null
                ? "active" : choice(request.courtStatus(), "active", "inactive");
        store.branch(branchId, true);
        requireType(typeId);
        String code;
        if (!create) {
            var before = store.lockCourt(courtId, branchId);
            code = store.sql().queryForObject("SELECT court_code FROM dbo.court WHERE court_id=?", String.class, courtId);
            if (request.courtCode() != null && !code.equals(text(request.courtCode(), 64))) {
                throw ContractException.validation("Mã sân đã cấp được giữ nguyên khi chỉnh sửa.");
            }
            if (!status.equals(before.status()) || before.typeId() != typeId) {
                var now = store.now();
                if (store.sql().queryForObject("SELECT COUNT(*) FROM dbo.court_allocation WHERE court_id=? AND ends_at>? AND "
                        + VenueStore.EFFECTIVE, Integer.class, courtId, now, now) > 0) {
                    throw ContractException.scheduleConflict();
                }
            }
            store.sql().update("UPDATE dbo.court SET court_type_id=?,court_status=? WHERE court_id=?",
                    typeId, status, courtId);
        } else {
            code = request.courtCode() == null || request.courtCode().isBlank()
                    ? nextCourtCode(branchId) : text(request.courtCode(), 64);
            if (store.sql().queryForObject("SELECT COUNT(*) FROM dbo.court WHERE branch_id=? AND court_code=?",
                    Integer.class, branchId, code) > 0) {
                throw ContractException.stateConflict("Mã sân đã được dùng trong chi nhánh.");
            }
            courtId = store.sql().queryForObject("""
                    INSERT dbo.court (branch_id,court_type_id,court_code,court_status)
                    OUTPUT INSERTED.court_id VALUES (?,?,?,?)
                    """, Long.class, branchId, typeId, code, status);
        }
        return new CourtView(courtId.toString(), Long.toString(branchId), Long.toString(typeId), code, status);
    }

    private String nextCourtCode(long branchId) {
        var largest = store.sql().queryForList("SELECT court_code FROM dbo.court WHERE branch_id=?", String.class, branchId)
                .stream().filter(code -> GENERATED_CODE.matcher(code).matches())
                .map(code -> new BigInteger(code.substring(1))).max(BigInteger::compareTo).orElse(BigInteger.ZERO);
        var next = String.format(Locale.ROOT, "S%03d", largest.add(BigInteger.ONE));
        if (next.length() > 64) {
            throw ContractException.stateConflict("Chi nhánh đã hết mã sân có thể cấp tự động.");
        }
        return next;
    }

    @Override
    public PageView<PriceView> prices(long branchId, PageQuery page) {
        store.branch(branchId, false);
        return store.page(page, """
                pricing_rule_id,branch_id,court_type_id,day_group,starts_at,ends_at,effective_from,effective_until,block_price
                """, "dbo.pricing_rule WHERE branch_id=?", "pricing_rule_id", (r,i) ->
                new PriceView(r.getString(1), r.getString(2), new PriceRequest(r.getString(3), r.getString(4),
                        VenueStore.time(r,5).toString(), VenueStore.time(r,6).toString(),
                        r.getObject(7, LocalDate.class), r.getObject(8, LocalDate.class),
                        r.getBigDecimal(9).toPlainString())), branchId);
    }

    @Override
    public PriceView savePrice(long branchId, Long priceId, PriceRequest request) {
        long typeId = id(request.courtTypeId());
        var group = choice(request.dayGroup(), "weekday", "weekend");
        var start = time(request.startTime());
        var end = time(request.endTime());
        var from = request.effectiveFrom();
        var until = request.effectiveUntil();
        var amount = money(request.blockPrice(), true);
        if (!PricingServiceImpl.onBlock(start) || !PricingServiceImpl.onBlock(end) || !start.isBefore(end)
                || from == null || (until != null && until.isBefore(from))) {
            throw ContractException.validation("Khung giờ hoặc ngày hiệu lực của biểu giá không hợp lệ.");
        }
        store.branch(branchId, true);
        requireType(typeId);
        record Dates(LocalDate from, LocalDate until) {}
        var previous = priceId == null ? null : VenueStore.required(store.sql().query(
                "SELECT effective_from,effective_until FROM dbo.pricing_rule WHERE branch_id=? AND pricing_rule_id=?",
                (row, index) -> new Dates(row.getObject(1, LocalDate.class), row.getObject(2, LocalDate.class)),
                branchId, priceId));
        var today = VenueSlot.local(store.now()).toLocalDate();
        if ((from.isBefore(today) && (previous == null || !from.equals(previous.from())))
                || (until != null && until.isBefore(today) && (previous == null || !until.equals(previous.until())))) {
            throw ContractException.validation("Không thể đặt ngày hiệu lực mới trong quá khứ.");
        }
        if (store.sql().queryForObject("""
                SELECT COUNT(*) FROM dbo.pricing_rule
                WHERE branch_id=? AND court_type_id=? AND day_group=?
                  AND starts_at<CONVERT(time(0),?) AND ends_at>CONVERT(time(0),?)
                  AND (effective_until IS NULL OR effective_until>=?)
                  AND (CAST(? AS date) IS NULL OR effective_from<=?)
                  AND (CAST(? AS bigint) IS NULL OR pricing_rule_id<>?)
                """, Integer.class, branchId, typeId, group, end.toString(), start.toString(),
                from, until, until, priceId, priceId) > 0) {
            throw ContractException.stateConflict("Biểu giá chồng khoảng hiệu lực và giờ chơi.");
        }
        if (priceId == null) {
            priceId = store.sql().queryForObject("""
                    INSERT dbo.pricing_rule (branch_id,court_type_id,day_group,starts_at,ends_at,
                        effective_from,effective_until,block_price)
                    OUTPUT INSERTED.pricing_rule_id VALUES (?,?,?,?,?,?,?,?)
                    """, Long.class, branchId, typeId, group, start, end, from, until, amount);
        } else {
            store.sql().update("""
                    UPDATE dbo.pricing_rule SET court_type_id=?,day_group=?,starts_at=?,ends_at=?,
                        effective_from=?,effective_until=?,block_price=? WHERE pricing_rule_id=?
                    """, typeId, group, start, end, from, until, amount, priceId);
        }
        return new PriceView(priceId.toString(), Long.toString(branchId), request);
    }

    @Override
    public List<PriceView> saveWeeklyPrices(long branchId, WeeklyPriceRequest request) {
        if (request.weekdayPrice() == null && request.weekendPrice() == null) {
            throw ContractException.validation("Nhập giá cho ít nhất một nhóm ngày.");
        }
        store.branch(branchId, true);
        var results = new ArrayList<PriceView>(2);
        if (request.weekdayPrice() != null) {
            results.add(savePrice(branchId, null, weeklyRule(request, "weekday", request.weekdayPrice())));
        }
        if (request.weekendPrice() != null) {
            results.add(savePrice(branchId, null, weeklyRule(request, "weekend", request.weekendPrice())));
        }
        return results;
    }

    private static PriceRequest weeklyRule(WeeklyPriceRequest request, String group, String amount) {
        return new PriceRequest(request.courtTypeId(), group, request.startTime(), request.endTime(),
                request.effectiveFrom(), request.effectiveUntil(), amount);
    }

    @Override
    @Transactional(readOnly = true)
    public PricingReadinessView pricingReadiness(long branchId) {
        var state = store.branch(branchId, false);
        var now = VenueSlot.local(store.now());
        var from = now.toLocalDate();
        var through = bookableThrough(from);
        var hours = store.hours(branchId);
        var rules = store.sql().query("""
                SELECT pricing_rule_id, court_type_id, day_group, starts_at, ends_at, effective_from, effective_until, block_price
                FROM dbo.pricing_rule
                WHERE branch_id=? AND effective_from<=? AND (effective_until IS NULL OR effective_until>=?)
                ORDER BY pricing_rule_id
                """, (row, index) -> new PricingReadiness.Rule(row.getString(1), row.getString(2), row.getString(3),
                VenueStore.time(row, 4), VenueStore.time(row, 5), row.getObject(6, LocalDate.class),
                row.getObject(7, LocalDate.class), row.getBigDecimal(8)), branchId, through, from);
        var types = store.sql().query("""
                SELECT t.court_type_id, t.name,
                    (SELECT COUNT(*) FROM dbo.court c
                     WHERE c.branch_id=? AND c.court_type_id=t.court_type_id AND c.court_status='active')
                FROM dbo.court_type t
                WHERE EXISTS (SELECT 1 FROM dbo.court c WHERE c.branch_id=? AND c.court_type_id=t.court_type_id)
                   OR EXISTS (SELECT 1 FROM dbo.pricing_rule p WHERE p.branch_id=? AND p.court_type_id=t.court_type_id)
                ORDER BY t.name, t.court_type_id
                """, (row, index) -> PricingReadiness.inspect(row.getString(1), row.getString(2), row.getInt(3),
                now, through, hours, rules), branchId, branchId, branchId);
        return new PricingReadinessView(state, from, through, types);
    }

    @Override
    public void requireType(long typeId) {
        VenueStore.required(store.sql().queryForList("SELECT court_type_id FROM dbo.court_type WHERE court_type_id=?",
                Long.class, typeId));
    }

    private static CourtTypeView courtType(ResultSet row, int index) throws SQLException {
        return new CourtTypeView(row.getString(1), row.getString(2), row.getString(3));
    }
}
