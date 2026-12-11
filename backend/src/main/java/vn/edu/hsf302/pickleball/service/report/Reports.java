package vn.edu.hsf302.pickleball.service.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.report.ReportRepository;
import vn.edu.hsf302.pickleball.repository.report.ReportRepository.ScheduleSlot;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

@Service
@Transactional(readOnly = true)
public class Reports {
    private final ReportRepository repository;
    private final BranchRepository branches;

    /** Khởi tạo dịch vụ đọc báo cáo và kiểm tra chi nhánh. */
    public Reports(ReportRepository repository, BranchRepository branches) {
        this.repository = repository;
        this.branches = branches;
    }

    /** Lập báo cáo theo kỳ địa phương và phạm vi chi nhánh đã kiểm tra. */
    public ReportView readReport(Actor actor, Long branch, LocalDate from, LocalDate to,
                                 String granularity, String bookingStatus) {
        authorize(actor, branch);
        if (from == null || to == null || from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > 365
                || from.getYear() < 1 || to.getYear() > 9998
                || !List.of("day", "month").contains(granularity)) {
            throw ContractException.validation("Khoảng ngày hoặc đơn vị tổng hợp báo cáo không hợp lệ.");
        }
        LocalDate end = to.plusDays(1);
        List<Period> periods = new ArrayList<>();
        for (LocalDate start = from; start.isBefore(end); ) {
            LocalDate next = "month".equals(granularity) ? start.withDayOfMonth(1).plusMonths(1) : start.plusDays(1);
            LocalDate limit = next.isBefore(end) ? next : end;
            LocalDate label = "month".equals(granularity) ? start.withDayOfMonth(1) : start;
            periods.addAll(periods(branch, start, limit, label, bookingStatus));
            start = limit;
        }
        return new ReportView(periods, repository.schedule(branch, utc(from), utc(end)));
    }

    /** Đọc lịch, số buổi đặt và thực thu trong ngày hiện tại của chi nhánh. */
    public DashboardView readDashboard(Actor actor, long branch) {
        LocalDate today = LocalDate.now(VenueSlot.ZONE);
        ReportView report = readReport(actor, branch, today, today, "day", null);
        Map<String, Long> counts = new TreeMap<>();
        Map<String, BigDecimal> net = new TreeMap<>();
        for (Period period : report.periods()) {
            counts.putAll(period.bookingCountsByStatus());
            if (period.currency() != null) {
                net.put(period.currency(), period.netCash());
            }
        }
        return new DashboardView(counts, report.courtSchedule(), net);
    }

    /** Ghép số buổi đặt và dòng tiền theo chi nhánh trong một kỳ. */
    private List<Period> periods(Long branch, LocalDate start, LocalDate end, LocalDate label, String status) {
        Map<Long, Map<String, Long>> counts = new TreeMap<>();
        repository.bookingCounts(branch, utc(start), utc(end), status).forEach(row ->
                counts.computeIfAbsent(row.branchId(), key -> new TreeMap<>()).put(row.status(), row.total()));
        List<Period> result = new ArrayList<>();
        var cash = repository.cash(branch, utc(start), utc(end));
        for (var row : cash) {
            result.add(new Period(row.branchId(), label, row.currency(), row.credited(), row.refunded(),
                    row.credited().subtract(row.refunded()), counts.getOrDefault(row.branchId(), Map.of())));
        }
        for (var entry : counts.entrySet()) {
            if (cash.stream().noneMatch(row -> row.branchId() == entry.getKey())) {
                result.add(new Period(entry.getKey(), label, null, BigDecimal.ZERO, BigDecimal.ZERO,
                        BigDecimal.ZERO, entry.getValue()));
            }
        }
        return result;
    }

    /** Kiểm quyền đọc báo cáo và xác nhận chi nhánh có tồn tại. */
    private void authorize(Actor actor, Long branch) {
        if (actor == null || !("admin".equals(actor.role()) || ("staff".equals(actor.role())
                && branch != null && Objects.equals(branch, actor.staffBranchId())))) {
            throw new AccessDeniedException("Không có quyền xem báo cáo trong phạm vi này.");
        }
        if (branch != null && !branches.existsById(branch)) {
            throw ContractException.notFound();
        }
    }

    /** Đổi đầu ngày địa phương thành thời điểm UTC dùng trong truy vấn. */
    private static LocalDateTime utc(LocalDate date) {
        return date.atStartOfDay(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }

    public record Period(long branchId, LocalDate periodStart, String currency, BigDecimal creditedAmount,
                         BigDecimal completedRefundAmount, BigDecimal netCash, Map<String, Long> bookingCountsByStatus) {}
    public record ReportView(List<Period> periods, List<ScheduleSlot> courtSchedule) {}
    public record DashboardView(Map<String, Long> bookingCountsByStatus, List<ScheduleSlot> todaySchedule,
                                Map<String, BigDecimal> netCashByCurrency) {}
}
