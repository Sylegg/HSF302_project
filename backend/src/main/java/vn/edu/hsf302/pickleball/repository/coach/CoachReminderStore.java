package vn.edu.hsf302.pickleball.repository.coach;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import vn.edu.hsf302.pickleball.service.coach.CoachReminderRecord;

@Repository
public class CoachReminderStore {
    private static final String JOINS = """
            FROM dbo.coach_reservation r
            JOIN dbo.booking b ON b.booking_id = r.booking_id
            JOIN dbo.coach c ON c.coach_id = r.coach_id AND c.branch_id = b.branch_id
            JOIN dbo.branch br ON br.branch_id = b.branch_id
            JOIN dbo.account a ON a.coach_id = r.coach_id AND a.role = 'coach'
            LEFT JOIN dbo.account customer ON customer.account_id = b.customer_account_id
            OUTER APPLY (
                SELECT STRING_AGG(CONVERT(nvarchar(max), court.court_code), N', ')
                    WITHIN GROUP (ORDER BY court.court_code) AS court_codes
                FROM dbo.court_allocation allocation
                JOIN dbo.court court ON court.court_id = allocation.court_id
                    AND court.branch_id = b.branch_id
                WHERE allocation.booking_id = b.booking_id
                    AND allocation.starts_at < r.ends_at
                    AND allocation.ends_at > r.starts_at
                    AND allocation.allocation_status IN ('allocated', 'in_use')
            ) courts
            """;

    private static final String SELECT_COLUMNS = """
            SELECT r.coach_reservation_id, b.booking_id, a.email_normalized,
                COALESCE(a.display_name, c.name), br.name,
                COALESCE(courts.court_codes, N'Chưa xác định'),
                COALESCE(customer.display_name, b.walk_in_name, N'Khách đặt sân'),
                COALESCE(customer.phone_normalized, b.walk_in_phone, N''),
                r.starts_at, r.ends_at, r.reservation_status, b.booking_status,
                c.coach_status, a.account_status, r.reminder_sent_at
            """;

    private static final RowMapper<CoachReminderRecord> ROW_MAPPER = CoachReminderStore::map;

    private final JdbcTemplate jdbc;

    public CoachReminderStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Long> findDueReservationIds(LocalDateTime startUtc, LocalDateTime endUtc) {
        return jdbc.queryForList("""
                SELECT r.coach_reservation_id
                """ + JOINS + """
                WHERE r.starts_at >= ? AND r.starts_at < ?
                    AND r.reservation_status = 'confirmed'
                    AND b.booking_status IN ('confirmed', 'checked_in')
                    AND c.coach_status = 'active'
                    AND a.account_status = 'active'
                    AND a.email_normalized IS NOT NULL
                    AND LTRIM(RTRIM(a.email_normalized)) <> ''
                    AND r.reminder_sent_at IS NULL
                ORDER BY r.starts_at, r.coach_reservation_id
                """, Long.class, startUtc, endUtc);
    }

    public Optional<CoachReminderRecord> lockById(long reservationId) {
        return jdbc.query(SELECT_COLUMNS + """
                FROM dbo.coach_reservation r WITH (UPDLOCK, ROWLOCK)
                JOIN dbo.booking b ON b.booking_id = r.booking_id
                JOIN dbo.coach c ON c.coach_id = r.coach_id AND c.branch_id = b.branch_id
                JOIN dbo.branch br ON br.branch_id = b.branch_id
                JOIN dbo.account a ON a.coach_id = r.coach_id AND a.role = 'coach'
                LEFT JOIN dbo.account customer ON customer.account_id = b.customer_account_id
                OUTER APPLY (
                    SELECT STRING_AGG(CONVERT(nvarchar(max), court.court_code), N', ')
                        WITHIN GROUP (ORDER BY court.court_code) AS court_codes
                    FROM dbo.court_allocation allocation
                    JOIN dbo.court court ON court.court_id = allocation.court_id
                        AND court.branch_id = b.branch_id
                    WHERE allocation.booking_id = b.booking_id
                        AND allocation.starts_at < r.ends_at
                        AND allocation.ends_at > r.starts_at
                        AND allocation.allocation_status IN ('allocated', 'in_use')
                ) courts
                WHERE r.coach_reservation_id = ?
                """, ROW_MAPPER, reservationId).stream().findFirst();
    }

    public void markSent(long reservationId) {
        int updated = jdbc.update("""
                UPDATE dbo.coach_reservation
                SET reminder_sent_at = SYSUTCDATETIME()
                WHERE coach_reservation_id = ? AND reminder_sent_at IS NULL
                """, reservationId);
        if (updated != 1) {
            throw new IllegalStateException("Coach reminder was not marked as sent.");
        }
    }

    private static CoachReminderRecord map(ResultSet row, int rowNumber) throws SQLException {
        return new CoachReminderRecord(
                row.getLong(1),
                row.getLong(2),
                row.getString(3),
                row.getString(4),
                row.getString(5),
                row.getString(6),
                row.getString(7),
                row.getString(8),
                localDateTime(row, 9),
                localDateTime(row, 10),
                row.getString(11),
                row.getString(12),
                row.getString(13),
                row.getString(14),
                localDateTime(row, 15)
        );
    }

    private static LocalDateTime localDateTime(ResultSet row, int column) throws SQLException {
        Timestamp timestamp = row.getTimestamp(column);
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }
}
