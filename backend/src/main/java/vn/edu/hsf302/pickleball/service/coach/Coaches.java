package vn.edu.hsf302.pickleball.service.coach;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

@Service
@Transactional(readOnly = true)
public class Coaches {
    private final JdbcTemplate jdbc;
    private final BranchRepository branches;

    /** Khởi tạo dịch vụ hồ sơ và lịch khả dụng HLV. */
    public Coaches(JdbcTemplate jdbc, BranchRepository branches) {
        this.jdbc = jdbc;
        this.branches = branches;
    }

    /** Phân trang hồ sơ HLV theo phạm vi chi nhánh. */
    public PageView<CoachView> list(Actor actor, long branch, PageQuery query) {
        requireScope(actor, branch, false);
        long total = jdbc.queryForObject("SELECT COUNT_BIG(*) FROM dbo.coach WHERE branch_id = ?", Long.class, branch);
        var ids = jdbc.queryForList("""
                SELECT coach_id FROM dbo.coach WHERE branch_id = ? ORDER BY coach_id
                OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
                """, Long.class, branch, (long) query.page() * query.size(), query.size());
        return new PageView<>(ids.stream().map(id -> read(branch, id)).toList(), query.page(), query.size(), total);
    }

    /** Trả danh sách HLV đang hoạt động cho biểu mẫu đặt sân. */
    public List<CoachOption> options(long branch) {
        if (!branches.existsById(branch)) {
            throw ContractException.notFound();
        }
        return jdbc.query("""
                SELECT coach_id, name FROM dbo.coach c WHERE c.branch_id = ? AND coach_status = 'active'
                  AND EXISTS (SELECT 1 FROM dbo.branch b WHERE b.branch_id = c.branch_id
                              AND b.operating_status = 'active')
                ORDER BY name, coach_id
                """, (row, index) -> new CoachOption(Long.toString(row.getLong(1)), row.getString(2)), branch);
    }

    /** Tạo hoặc sửa hồ sơ và giữ lịch của các lượt thuê đang có hiệu lực. */
    @Transactional
    public CoachView save(Actor actor, long branch, Long coach, Profile request) {
        requireScope(actor, branch, true);
        var issues = new ArrayList<String>();
        if (request.name() == null || request.name().isBlank() || request.name().strip().length() > 160) {
            issues.add("Tên huấn luyện viên phải có từ 1 đến 160 ký tự.");
        }
        if (request.hourlyPrice() == null || request.hourlyPrice().signum() < 0
                || request.hourlyPrice().stripTrailingZeros().scale() > 4
                || request.hourlyPrice().compareTo(new BigDecimal("1000000000000000")) >= 0) {
            issues.add("Giá theo giờ phải từ 0 đến 999.999.999.999.999,9999 và có tối đa 4 chữ số thập phân.");
        }
        if (!("active".equals(request.coachStatus()) || "inactive".equals(request.coachStatus()))) {
            issues.add("Chọn trạng thái Hoạt động hoặc Ngừng hoạt động.");
        }
        if (!issues.isEmpty()) {
            throw ContractException.validation(String.join(" ", issues));
        }
        if (coach == null) {
            coach = jdbc.queryForObject("""
                    INSERT dbo.coach (branch_id, name, coach_status, current_hourly_price)
                    OUTPUT inserted.coach_id VALUES (?, ?, ?, ?)
                    """, Long.class, branch, request.name().strip(), request.coachStatus(), request.hourlyPrice());
        } else {
            lock(branch, coach);
            if ("inactive".equals(request.coachStatus()) && hasFutureReservations(coach)) {
                throw ContractException.stateConflict("HLV còn lượt thuê đã xác nhận hoặc đang giữ chỗ. "
                        + "Chỉ có thể ngừng hoạt động sau khi các lượt này kết thúc, hết hạn hoặc được hủy.");
            }
            jdbc.update("""
                    UPDATE dbo.coach SET name = ?, coach_status = ?, current_hourly_price = ? WHERE coach_id = ?
                    """, request.name().strip(), request.coachStatus(), request.hourlyPrice(), coach);
        }
        return read(branch, coach);
    }

    /** Thay lịch tuần sau khi kiểm khoảng giao nhau và bảo toàn lượt đã giữ. */
    @Transactional
    public CoachView availability(Actor actor, long branch, long coach, List<Hour> input) {
        requireScope(actor, branch, false);
        lock(branch, coach);
        if (input == null || input.size() > 336) {
            throw ContractException.validation("Gửi danh sách lịch tuần với tối đa 336 khung giờ.");
        }
        for (int index = 0; index < input.size(); index++) {
            var hour = input.get(index);
            int row = index + 1;
            if (hour == null || hour.isoWeekday() < 1 || hour.isoWeekday() > 7) {
                throw ContractException.validation("Khung " + row + " cần chọn một ngày trong tuần.");
            }
            if (hour.openTime() == null || hour.closeTime() == null) {
                throw ContractException.validation("Khung " + row + " cần đủ giờ bắt đầu và kết thúc.");
            }
            if (!hour.openTime().isBefore(hour.closeTime())) {
                throw ContractException.validation("Khung " + row + " phải có giờ kết thúc sau giờ bắt đầu.");
            }
        }
        var hours = input.stream().sorted(Comparator.comparing(Hour::isoWeekday).thenComparing(Hour::openTime)).toList();
        for (int index = 1; index < hours.size(); index++) {
            Hour before = hours.get(index - 1);
            Hour next = hours.get(index);
            if (before.isoWeekday() == next.isoWeekday() && before.closeTime().isAfter(next.openTime())) {
                throw ContractException.validation("Hai khung " + period(before) + " và " + period(next)
                        + " bị chồng giờ trong cùng ngày.");
            }
        }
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
                throw ContractException.stateConflict("Lịch mới bỏ sót lượt thuê đang có hiệu lực vào " + period(slot)
                        + ". Hãy giữ một khung giờ bao trọn lượt thuê này.");
            }
        }
        jdbc.update("DELETE FROM dbo.coach_availability WHERE coach_id = ?", coach);
        for (Hour hour : hours) {
            jdbc.update("INSERT dbo.coach_availability (coach_id, weekday, starts_at, ends_at) VALUES (?, ?, ?, ?)",
                    coach, hour.isoWeekday(), java.sql.Time.valueOf(hour.openTime()), java.sql.Time.valueOf(hour.closeTime()));
        }
        return read(branch, coach);
    }

    private static String period(Hour hour) {
        String day = hour.isoWeekday() == 7 ? "Chủ nhật" : "thứ " + (hour.isoWeekday() + 1);
        return day + " " + hour.openTime() + "–" + hour.closeTime();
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
    private CoachView read(long branch, long coach) {
        var slots = jdbc.query("""
                SELECT weekday, starts_at, ends_at FROM dbo.coach_availability
                WHERE coach_id = ? ORDER BY weekday, starts_at
                """, (row, index) -> new Hour(row.getInt(1), row.getTime(2).toLocalTime(),
                row.getTime(3).toLocalTime()), coach);
        return jdbc.query("""
                SELECT name, current_hourly_price, coach_status FROM dbo.coach WHERE branch_id = ? AND coach_id = ?
                """, (row, index) -> new CoachView(Long.toString(coach), Long.toString(branch), row.getString(1),
                row.getBigDecimal(2).toPlainString(), row.getString(3), slots), branch, coach)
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

    public record Profile(String name, BigDecimal hourlyPrice, String coachStatus) {}
    public record Hour(int isoWeekday, LocalTime openTime, LocalTime closeTime) {}
    public record CoachOption(String coachId, String name) {}
    public record CoachView(String coachId, String branchId, String name, String hourlyPrice, String coachStatus, List<Hour> slots) {}
}
