package vn.edu.hsf302.pickleball.service.coach;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

@Service
@Transactional(readOnly = true)
public class Coaches {
    private final JdbcTemplate jdbc;
    private final VenueStore venue;
    private final BranchRepository branches;

    /** Khởi tạo dịch vụ hồ sơ và lịch khả dụng HLV. */
    public Coaches(JdbcTemplate jdbc, BranchRepository branches, VenueStore venue) {
        this.jdbc = jdbc;
        this.branches = branches;
        this.venue = venue;
    }

    /** Phân trang hồ sơ HLV theo phạm vi chi nhánh. */
    public PageView<CoachView> list(Actor actor, long branch, PageQuery query) {
        requireScope(actor, branch, false);
        long total = jdbc.queryForObject("SELECT COUNT_BIG(*) FROM dbo.coach WHERE branch_id = ?", Long.class, branch);
        var ids = jdbc.queryForList("""
                SELECT coach_id FROM dbo.coach WHERE branch_id = ? ORDER BY coach_id
                OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
                """, Long.class, branch, (long) query.page() * query.size(), query.size());
        return new PageView<>(ids.stream().map(id -> read(branch, id, actor)).toList(), query.page(), query.size(), total);
    }

    /** Trả danh sách HLV đang hoạt động cho biểu mẫu đặt sân. */
    public List<CoachOption> options(long branch) {
        if (!branches.existsById(branch)) {
            throw ContractException.notFound();
        }
        return jdbc.query("""
                SELECT coach_id, name,bio,specialization,experience_years,current_hourly_price FROM dbo.coach c WHERE c.branch_id = ? AND coach_status = 'active'
                  AND EXISTS (SELECT 1 FROM dbo.branch b WHERE b.branch_id = c.branch_id
                              AND b.operating_status = 'active')
                ORDER BY name, coach_id
                """, (row, index) -> new CoachOption(Long.toString(row.getLong(1)), row.getString(2),row.getString(3),row.getString(4),(Integer)row.getObject(5,Integer.class),row.getBigDecimal(6).toPlainString()), branch);
    }

    /** Tạo hoặc sửa hồ sơ và giữ lịch của các lượt thuê đang có hiệu lực. */
    @Transactional
    public CoachView save(Actor actor, long branch, Long coach, Profile request) {
        requireScope(actor, branch, true);
        if (request.name() == null || request.name().isBlank() || request.name().strip().length() > 160
                || request.hourlyPrice() == null || request.hourlyPrice().signum() < 0
                || request.hourlyPrice().stripTrailingZeros().scale() > 4
                || request.hourlyPrice().compareTo(new BigDecimal("1000000000000000")) >= 0
                || !("active".equals(request.coachStatus()) || "inactive".equals(request.coachStatus()))) {
            throw ContractException.validation("Tên, giá giờ hoặc trạng thái HLV không hợp lệ.");
        }
        if (coach == null) {
            coach = jdbc.queryForObject("""
                    INSERT dbo.coach (branch_id, name, coach_status, current_hourly_price)
                    OUTPUT inserted.coach_id VALUES (?, ?, ?, ?)
                    """, Long.class, branch, request.name().strip(), request.coachStatus(), request.hourlyPrice());
        } else {
            lock(branch, coach);
            if ("inactive".equals(request.coachStatus()) && hasFutureReservations(coach)) {
                throw ContractException.stateConflict("HLV còn lượt thuê đang có hiệu lực.");
            }
            jdbc.update("""
                    UPDATE dbo.coach SET name = ?, coach_status = ?, current_hourly_price = ? WHERE coach_id = ?
                    """, request.name().strip(), request.coachStatus(), request.hourlyPrice(), coach);
        }
        jdbc.update("UPDATE dbo.coach SET bio=?, specialization=?, experience_years=?, share_pct=COALESCE(?,share_pct) WHERE coach_id=?",
                request.bio(), request.specialization(), request.experienceYears(), request.sharePct(), coach);
        return read(branch, coach, actor);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.SERIALIZABLE)
    public void transfer(Actor actor, long branch, long coach, long destination) {
        requireScope(actor, branch, true);
        if (branch == destination) throw ContractException.validation("Hãy chọn chi nhánh khác.");
        if (jdbc.queryForList("""
                SELECT branch_id FROM dbo.branch WITH (UPDLOCK,HOLDLOCK)
                WHERE branch_id=? AND operating_status='active'
                """, Long.class, destination).isEmpty()) {
            throw ContractException.stateConflict("Chi nhánh nhận không tồn tại hoặc đã ngừng hoạt động.");
        }
        lock(branch, coach);
        if (hasFutureReservations(coach)) {
            throw ContractException.stateConflict("HLV còn buổi dạy chưa kết thúc hoặc lượt giữ chỗ còn hạn. Vui lòng xử lý lịch trước khi chuyển.");
        }
        var hours = venue.hours(destination);
        var monday = LocalDate.of(2000, 1, 3);
        for (Hour hour : readHours(coach)) {
            var day = monday.plusDays(hour.isoWeekday() - 1L);
            if (!VenueStore.covers(hours, new VenueSlot(day.atTime(hour.openTime()), day.atTime(hour.closeTime())))) {
                String weekday = hour.isoWeekday() == 7 ? "Chủ nhật" : "Thứ " + (hour.isoWeekday() + 1);
                throw ContractException.stateConflict(weekday + " " + hour.openTime() + " – " + hour.closeTime()
                        + " nằm ngoài giờ mở cửa chi nhánh mới. Hãy chỉnh lịch rảnh trước khi chuyển.");
            }
        }
        if (jdbc.update("UPDATE dbo.coach SET branch_id=? WHERE coach_id=? AND branch_id=?", destination, coach, branch) != 1)
            throw ContractException.stateConflict("HLV đã đổi chi nhánh. Vui lòng tải lại.");
        jdbc.update("""
                INSERT dbo.coach_branch_transfer(coach_id,from_branch_id,to_branch_id,transferred_by)
                VALUES (?,?,?,?)
                """, coach, branch, destination, actor.accountId());
    }

    /** Thay lịch tuần sau khi kiểm khoảng giao nhau và bảo toàn lượt đã giữ. */
    @Transactional
    public CoachView availability(Actor actor, long branch, long coach, List<Hour> input) {
        requireScope(actor, branch, false);
        lock(branch, coach);
        replaceAvailability(coach, validatedHours(input));
        return read(branch, coach, actor);
    }

    public List<Hour> ownAvailability(long account, Long coach) {
        ownBranch(account, coach);
        return readHours(coach);
    }

    @Transactional
    public List<Hour> updateOwnAvailability(long account, Long coach, List<Hour> input) {
        var hours = validatedHours(input);
        long branch = ownBranch(account, coach);
        lock(branch, coach);
        if (ownBranch(account, coach) != branch) throw ContractException.notFound();

        var operatingHours = venue.hours(branch);
        var monday = LocalDate.of(2000, 1, 3);
        for (Hour hour : hours) {
            var date = monday.plusDays(hour.isoWeekday() - 1L);
            var slot = new VenueSlot(date.atTime(hour.openTime()), date.atTime(hour.closeTime()));
            if (!VenueStore.covers(operatingHours, slot)) {
                throw ContractException.validation("Các khung lịch rảnh phải nằm trong giờ hoạt động của chi nhánh.");
            }
        }
        replaceAvailability(coach, hours);
        return readHours(coach);
    }

    private long ownBranch(long account, Long coach) {
        if (coach == null) throw ContractException.forbidden("Tài khoản chưa liên kết với HLV.");
        return jdbc.queryForList("""
                SELECT c.branch_id FROM dbo.account a JOIN dbo.coach c ON c.coach_id = a.coach_id
                WHERE a.account_id = ? AND c.coach_id = ? AND a.role = 'coach'
                  AND a.account_status = 'active' AND c.coach_status = 'active'
                """, Long.class, account, coach).stream().findFirst()
                .orElseThrow(() -> ContractException.forbidden("Không có quyền quản lý lịch rảnh của HLV này."));
    }

    private List<Hour> validatedHours(List<Hour> input) {
        if (input == null || input.size() > 336 || input.stream().anyMatch(hour ->
                hour == null || hour.isoWeekday() < 1 || hour.isoWeekday() > 7
                || hour.openTime() == null || hour.closeTime() == null || !hour.openTime().isBefore(hour.closeTime()))) {
            throw ContractException.validation("Lịch khả dụng HLV không hợp lệ.");
        }
        var hours = input.stream().sorted(Comparator.comparing(Hour::isoWeekday).thenComparing(Hour::openTime)).toList();
        for (int index = 1; index < hours.size(); index++) {
            Hour before = hours.get(index - 1);
            Hour next = hours.get(index);
            if (before.isoWeekday() == next.isoWeekday() && before.closeTime().isAfter(next.openTime())) {
                throw ContractException.validation("Các khung giờ không được chồng nhau.");
            }
        }
        return hours;
    }

    private void replaceAvailability(long coach, List<Hour> hours) {
        var occupied = jdbc.query("""
                SELECT starts_at, ends_at FROM dbo.coach_reservation
                WHERE coach_id = ? AND ends_at > SYSUTCDATETIME()
                    AND (reservation_status = 'confirmed' OR
                         (reservation_status = 'held' AND hold_expires_at > SYSUTCDATETIME()))
                """, (row, index) -> {
            var start = vn.edu.hsf302.pickleball.dto.VenueSlot.local(row.getTimestamp(1).toLocalDateTime());
            var end = vn.edu.hsf302.pickleball.dto.VenueSlot.local(row.getTimestamp(2).toLocalDateTime());
            return new Hour(start.getDayOfWeek().getValue(), start.toLocalTime(), end.toLocalTime());
        }, coach);
        for (Hour slot : occupied) {
            if (hours.stream().noneMatch(hour -> hour.isoWeekday() == slot.isoWeekday()
                    && !hour.openTime().isAfter(slot.openTime()) && !hour.closeTime().isBefore(slot.closeTime()))) {
                throw ContractException.stateConflict("Lịch mới ảnh hưởng lượt thuê đang có hiệu lực.");
            }
        }
        jdbc.update("DELETE FROM dbo.coach_availability WHERE coach_id = ?", coach);
        for (Hour hour : hours) {
            jdbc.update("INSERT dbo.coach_availability (coach_id, weekday, starts_at, ends_at) VALUES (?, ?, ?, ?)",
                    coach, hour.isoWeekday(), java.sql.Time.valueOf(hour.openTime()), java.sql.Time.valueOf(hour.closeTime()));
        }
    }

    /** Giữ khóa HLV theo cùng thứ tự với luồng đặt thuê. */
    private void lock(long branch, long coach) {
        if (jdbc.queryForList("SELECT coach_id FROM dbo.coach WITH (UPDLOCK, HOLDLOCK) WHERE branch_id = ? AND coach_id = ?",
                Long.class, branch, coach).isEmpty()) {
            throw ContractException.notFound();
        }
    }

    /** Kiểm còn lượt thuê đã xác nhận hoặc giữ chưa hết hạn. */
    private boolean hasFutureReservations(long coach) {
        return !jdbc.queryForList("""
                SELECT TOP 1 coach_reservation_id FROM dbo.coach_reservation
                WHERE coach_id = ? AND ends_at > SYSUTCDATETIME()
                    AND (reservation_status = 'confirmed' OR
                         (reservation_status = 'held' AND hold_expires_at > SYSUTCDATETIME()))
                """, Long.class, coach).isEmpty();
    }

    /** Đọc hồ sơ kèm các giờ khả dụng đã lưu. */
    private List<Hour> readHours(long coach) {
        return jdbc.query("""
                SELECT weekday, starts_at, ends_at FROM dbo.coach_availability
                WHERE coach_id = ? ORDER BY weekday, starts_at
                """, (row, index) -> new Hour(row.getInt(1), row.getTime(2).toLocalTime(),
                row.getTime(3).toLocalTime()), coach);
    }

    private CoachView read(long branch, long coach, Actor actor) {
        var slots = readHours(coach);
        return jdbc.query("""
                SELECT name, current_hourly_price, coach_status,bio,specialization,experience_years,
                    (SELECT account_status FROM dbo.account a WHERE a.coach_id=coach.coach_id) linked,
                    (SELECT email_normalized FROM dbo.account a WHERE a.coach_id=coach.coach_id) linked_email,
                    share_pct
                FROM dbo.coach WHERE branch_id = ? AND coach_id = ?
                """, (row, index) -> new CoachView(Long.toString(coach), Long.toString(branch), row.getString(1),
                row.getBigDecimal(2).toPlainString(), row.getString(3), slots,row.getString(4),row.getString(5),
                row.getObject(6,Integer.class),row.getString(7),row.getString(8),
                "admin".equals(actor.role()) ? row.getBigDecimal(9) : null), branch, coach)
                .stream().findFirst().orElseThrow(ContractException::notFound);
    }

    /** Giới hạn sửa hồ sơ cho Admin và vận hành lịch theo chi nhánh. */
    private void requireScope(Actor actor, long branch, boolean adminOnly) {
        if (actor == null || !("admin".equals(actor.role()) ||
                (!adminOnly && "staff".equals(actor.role()) && Objects.equals(actor.staffBranchId(), branch)))) {
            throw ContractException.forbidden("Không có quyền quản lý HLV tại chi nhánh.");
        }
        if (!branches.existsById(branch)) {
            throw ContractException.notFound();
        }
    }

    public record Profile(String name, BigDecimal hourlyPrice, String coachStatus,@jakarta.validation.constraints.Size(max=1000) String bio,@jakarta.validation.constraints.Size(max=160) String specialization,@jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(80) Integer experienceYears, @jakarta.validation.constraints.DecimalMin("0") @jakarta.validation.constraints.DecimalMax("100") @jakarta.validation.constraints.Digits(integer=3,fraction=2) BigDecimal sharePct) {}
    public record Hour(int isoWeekday, LocalTime openTime, LocalTime closeTime) {}
    public record CoachOption(String coachId, String name,String bio,String specialization,Integer experienceYears,String hourlyPrice) {}
    public record CoachView(String coachId, String branchId, String name, String hourlyPrice, String coachStatus,
                            List<Hour> slots,String bio,String specialization,Integer experienceYears,
                            String linkedStatus,String linkedEmail,BigDecimal sharePct) {}
}
