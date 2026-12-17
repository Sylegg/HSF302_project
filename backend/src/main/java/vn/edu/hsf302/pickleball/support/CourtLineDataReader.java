package vn.edu.hsf302.pickleball.support;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class CourtLineDataReader {
    private static final String[] WEEKDAYS = {
            "", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"
    };
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
    private final JdbcTemplate jdbc;

    public CourtLineDataReader(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public CourtLineContext read() {
        return new CourtLineContext(readBranches(), readOfferings(), readPublicTournaments());
    }

    private List<BranchInfo> readBranches() {
        var rows = jdbc.query("""
                SELECT b.branch_id,b.name,h.weekday,h.opens_at,h.closes_at
                FROM dbo.branch b
                LEFT JOIN dbo.operating_hours h ON h.branch_id=b.branch_id
                WHERE b.operating_status='active'
                ORDER BY b.branch_id,h.weekday,h.opens_at
                """, (row, index) -> new BranchRow(
                row.getLong("branch_id"), row.getString("name"), row.getObject("weekday") == null
                        ? null : row.getInt("weekday"),
                row.getTime("opens_at") == null ? null : row.getTime("opens_at").toLocalTime(),
                row.getTime("closes_at") == null ? null : row.getTime("closes_at").toLocalTime()));

        Map<Long, BranchBuilder> branches = new LinkedHashMap<>();
        for (var row : rows) {
            var branch = branches.computeIfAbsent(row.id(), id -> new BranchBuilder(id, row.name()));
            if (row.weekday() != null && row.opensAt() != null && row.closesAt() != null) {
                branch.hours().add(WEEKDAYS[row.weekday()] + " " + TIME.format(row.opensAt())
                        + "-" + TIME.format(row.closesAt()));
            }
        }
        return branches.values().stream()
                .map(branch -> new BranchInfo(branch.id(), branch.name(), List.copyOf(branch.hours())))
                .toList();
    }

    private List<OfferingInfo> readOfferings() {
        return jdbc.query("""
                SELECT b.name AS branch_name,s.name AS service_name,s.service_kind,s.unit_label,o.unit_price
                FROM dbo.branch_service_offering o
                JOIN dbo.branch b ON b.branch_id=o.branch_id
                JOIN dbo.service s ON s.service_id=o.service_id
                WHERE b.operating_status='active' AND o.availability_status='available'
                ORDER BY b.name,s.service_kind,s.name
                """, (row, index) -> new OfferingInfo(
                row.getString("branch_name"), row.getString("service_name"), row.getString("service_kind"),
                row.getString("unit_label"), row.getBigDecimal("unit_price")));
    }

    private List<TournamentInfo> readPublicTournaments() {
        return jdbc.query("""
                SELECT t.tournament_id,b.name AS branch_name,t.registration_opens_at,
                       t.registration_closes_at,t.team_capacity,t.prize_description,t.tournament_status,
                       (SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id=t.tournament_id
                        AND tm.registration_status IN ('received','confirmed')) AS occupied
                FROM dbo.tournament t
                JOIN dbo.branch b ON b.branch_id=t.branch_id
                WHERE b.operating_status='active' AND (t.tournament_status='in_progress'
                    OR (t.tournament_status='registration_open'
                        AND (t.registration_opens_at IS NULL OR t.registration_opens_at<=SYSUTCDATETIME())
                        AND (t.registration_closes_at IS NULL OR t.registration_closes_at>SYSUTCDATETIME())))
                ORDER BY t.registration_closes_at,t.tournament_id
                """, (row, index) -> new TournamentInfo(
                row.getLong("tournament_id"), row.getString("branch_name"),
                localDateTime(row, "registration_opens_at"), localDateTime(row, "registration_closes_at"),
                row.getInt("team_capacity"), row.getString("prize_description"),
                row.getString("tournament_status"), row.getInt("occupied")));
    }

    private static LocalDateTime localDateTime(ResultSet row, String column) throws SQLException {
        Timestamp value = row.getTimestamp(column);
        return value == null ? null : vn.edu.hsf302.pickleball.dto.VenueSlot.local(value.toLocalDateTime());
    }

    private record BranchRow(long id, String name, Integer weekday, LocalTime opensAt, LocalTime closesAt) {}

    private static final class BranchBuilder {
        private final long id;
        private final String name;
        private final List<String> hours = new ArrayList<>();

        private BranchBuilder(long id, String name) {
            this.id = id;
            this.name = name;
        }

        long id() { return id; }
        String name() { return name; }
        List<String> hours() { return hours; }
    }

    public record BranchInfo(long id, String name, List<String> hours) {}
    public record OfferingInfo(String branchName, String name, String kind, String unit, BigDecimal price) {}
    public record TournamentInfo(long id, String branchName, LocalDateTime opensAt, LocalDateTime closesAt,
                                 int teamCapacity, String prizeDescription, String status, int occupied) {
        public int remaining() { return Math.max(0, teamCapacity - occupied); }
        public boolean playing() { return "in_progress".equals(status); }
    }
    public record CourtLineContext(List<BranchInfo> branches, List<OfferingInfo> offerings,
                                   List<TournamentInfo> tournaments) {}
}
