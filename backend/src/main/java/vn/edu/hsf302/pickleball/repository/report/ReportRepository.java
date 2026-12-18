package vn.edu.hsf302.pickleball.repository.report;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ReportRepository {
    private final JdbcTemplate jdbc;

    /** Khởi tạo truy vấn đọc báo cáo. */
    public ReportRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Tổng hợp khoản thu hợp lệ và hoàn hoàn tất theo chi nhánh và đơn vị tiền. */
    public List<Cash> cash(Long branch, LocalDateTime from, LocalDateTime to) {
        return jdbc.query("""
                SELECT o.branch_id, r.currency,
                    SUM(CASE WHEN f.flow_kind = 'receipt' THEN f.amount_observed ELSE 0 END) AS credited,
                    SUM(CASE WHEN f.flow_kind = 'refund' THEN f.amount_observed ELSE 0 END) AS refunded
                FROM dbo.order_collection c
                JOIN dbo.orders o ON o.order_id = c.order_id
                JOIN dbo.financial_transaction r ON r.financial_transaction_id = c.financial_transaction_id
                JOIN dbo.financial_transaction f ON
                    (f.financial_transaction_id = c.financial_transaction_id
                     AND f.flow_kind = 'receipt' AND c.credited_at >= ? AND c.credited_at < ?)
                    OR (f.original_collection_id = c.financial_transaction_id
                        AND f.flow_kind = 'refund' AND f.completed_at >= ? AND f.completed_at < ?)
                WHERE f.verification_status = 'verified' AND f.currency = r.currency
                    AND (? IS NULL OR o.branch_id = ?)
                GROUP BY o.branch_id, r.currency
                ORDER BY o.branch_id, r.currency
                """, (row, index) -> new Cash(row.getLong("branch_id"), row.getString("currency").trim(),
                row.getBigDecimal("credited"), row.getBigDecimal("refunded")), from, to, from, to, branch, branch);
    }

    /** Đếm buổi đặt theo ngày bắt đầu, chi nhánh và trạng thái. */
    public List<BookingCount> bookingCounts(Long branch, LocalDateTime from, LocalDateTime to, String status) {
        return jdbc.query("""
                SELECT branch_id, booking_status, COUNT_BIG(*) AS total
                FROM dbo.booking
                WHERE starts_at >= ? AND starts_at < ?
                    AND (? IS NULL OR branch_id = ?) AND (? IS NULL OR booking_status = ?)
                GROUP BY branch_id, booking_status
                """, (row, index) -> new BookingCount(row.getLong("branch_id"), row.getString("booking_status"),
                row.getLong("total")), from, to, branch, branch, status, status);
    }

    /** Đọc phân bổ sân giao với kỳ báo cáo và bỏ qua lượt giữ đã hết hạn. */
    public List<ScheduleSlot> schedule(Long branch, LocalDateTime from, LocalDateTime to) {
        return jdbc.query("""
                SELECT c.branch_id, a.court_id, c.court_code, a.booking_id, a.starts_at, a.ends_at, a.allocation_status
                FROM dbo.court_allocation a
                JOIN dbo.court c ON c.court_id = a.court_id
                WHERE a.starts_at < ? AND a.ends_at > ? AND (? IS NULL OR c.branch_id = ?)
                    AND (a.allocation_status <> 'held' OR a.hold_expires_at > SYSUTCDATETIME())
                ORDER BY a.starts_at, a.court_id, a.allocation_id
                """, (row, index) -> new ScheduleSlot(row.getLong("branch_id"), row.getLong("court_id"),
                row.getString("court_code"), row.getObject("booking_id", Long.class), row.getTimestamp("starts_at").toLocalDateTime(),
                row.getTimestamp("ends_at").toLocalDateTime(), row.getString("allocation_status")),
                to, from, branch, branch);
    }

    public record Cash(long branchId, String currency, BigDecimal credited, BigDecimal refunded) {}
    public record BookingCount(long branchId, String status, long total) {}
    public record ScheduleSlot(long branchId, long courtId, String courtCode, Long bookingId, LocalDateTime start,
                               LocalDateTime end, String allocationStatus) {}
}
