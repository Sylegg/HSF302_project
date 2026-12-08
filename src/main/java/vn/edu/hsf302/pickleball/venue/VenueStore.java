package vn.edu.hsf302.pickleball.venue;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.ArrayList;
import java.util.Arrays;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import vn.edu.hsf302.pickleball.shared.contract.PageQuery;
import vn.edu.hsf302.pickleball.shared.contract.PageView;
import vn.edu.hsf302.pickleball.shared.web.ContractException;

@Repository
class VenueStore {
    static final String EFFECTIVE = """
            (allocation_status IN ('allocated', 'in_use')
             OR (allocation_status = 'held' AND hold_expires_at > ?))
            """;
    private final JdbcTemplate sql;

    VenueStore(JdbcTemplate sql) { this.sql = sql; }

    JdbcTemplate sql() { return sql; }

    <T> PageView<T> page(PageQuery page, String columns, String from, String order,
                      RowMapper<T> mapper, Object... parameters) {
        long total = sql.queryForObject("SELECT COUNT_BIG(*) FROM " + from, Long.class, parameters);
        var values = new ArrayList<>(Arrays.asList(parameters));
        values.add((long) page.page() * page.size());
        values.add(page.size());
        var rows = sql.query("SELECT " + columns + " FROM " + from + " ORDER BY " + order
                + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY", mapper, values.toArray());
        return new PageView<>(rows, page.page(), page.size(), total);
    }

    String branch(long id, boolean write) {
        String query = write
                ? "SELECT operating_status FROM dbo.branch WITH (XLOCK,HOLDLOCK) WHERE branch_id=?"
                : "SELECT operating_status FROM dbo.branch WITH (HOLDLOCK) WHERE branch_id=?";
        return required(sql.queryForList(query, String.class, id));
    }

    CourtRow lockCourt(long courtId, long branchId) {
        return required(sql.query("""
                SELECT court_type_id,court_status FROM dbo.court WITH (UPDLOCK,HOLDLOCK)
                WHERE court_id=? AND branch_id=?
                """, (r, i) -> new CourtRow(r.getLong(1), r.getString(2)), courtId, branchId));
    }

    List<Long> courtIds(long branchId, long courtTypeId) {
        return sql.queryForList("""
                SELECT court_id FROM dbo.court WHERE branch_id=? AND court_type_id=?
                AND court_status='active' ORDER BY court_id
                """, Long.class, branchId, courtTypeId);
    }

    LocalDateTime now() {
        return sql.queryForObject("SELECT CONVERT(datetime2(3),SYSUTCDATETIME())",
                (row, index) -> dateTime(row, 1));
    }

    boolean free(long courtId, VenueSlot slot, LocalDateTime now) {
        return sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.court_allocation WHERE court_id=?
                AND starts_at < ? AND ends_at > ? AND
                """ + EFFECTIVE, Integer.class, courtId, slot.utcEnd(), slot.utcStart(), now) == 0;
    }

    List<Hours> hours(long branchId) {
        return sql.query("""
                SELECT weekday,opens_at,closes_at FROM dbo.operating_hours
                WHERE branch_id=? ORDER BY weekday,opens_at
                """, (r, i) -> new Hours(r.getInt(1), time(r, 2), time(r, 3)), branchId);
    }

    static boolean covers(List<Hours> hours, VenueSlot slot) {
        int weekday = slot.start().getDayOfWeek().getValue();
        LocalTime coveredUntil = slot.start().toLocalTime();
        for (var hour : hours) {
            if (hour.isoWeekday() == weekday && !hour.openTime().isAfter(coveredUntil)
                    && hour.closeTime().isAfter(coveredUntil)) {
                coveredUntil = hour.closeTime();
            }
        }
        return !coveredUntil.isBefore(slot.end().toLocalTime());
    }

    static <T> T required(List<T> rows) {
        if (rows.isEmpty()) throw ContractException.notFound();
        return rows.getFirst();
    }

    static LocalDateTime dateTime(ResultSet row, int index) throws SQLException {
        return row.getTimestamp(index).toLocalDateTime();
    }

    static LocalTime time(ResultSet row, int index) throws SQLException {
        return LocalTime.parse(row.getString(index));
    }

    record Hours(int isoWeekday, LocalTime openTime, LocalTime closeTime) {}
    record CourtRow(long typeId, String status) {}
}
