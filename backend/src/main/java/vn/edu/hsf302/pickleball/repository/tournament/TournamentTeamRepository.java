package vn.edu.hsf302.pickleball.repository.tournament;

import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView;

@Repository
public class TournamentTeamRepository {
    private final JdbcTemplate sql;

    /** Khởi tạo bộ truy cập dữ liệu đăng ký đội. */
    public TournamentTeamRepository(JdbcTemplate sql) {
        this.sql = sql;
    }

    /** Kiểm tra tài khoản Customer còn hoạt động dưới khóa. */
    public boolean lockActiveCustomer(long accountId) {
        return !sql.queryForList("""
                SELECT account_id FROM dbo.account WITH (UPDLOCK, HOLDLOCK)
                WHERE account_id = ? AND role = 'customer' AND account_status = 'active'
                """, Long.class, accountId).isEmpty();
    }

    /** Tìm mã hội viên theo số điện thoại đăng ký. */
    public Optional<Long> findCustomerIdByPhone(String phone) {
        return sql.queryForList("""
                SELECT account_id FROM dbo.account
                WHERE phone_normalized = ? AND role = 'customer' AND account_status = 'active'
                """, Long.class, phone).stream().findFirst();
    }

    /** Đọc đăng ký gần nhất do tài khoản gửi. */
    public Optional<TeamRegistrationView> findSubmittedRegistration(long tournamentId, long submitter) {
        return sql.query("""
                SELECT TOP (1) team_no, registration_status FROM dbo.team
                WHERE tournament_id = ? AND submitted_by_account_id = ?
                ORDER BY team_no DESC
                """, (row, index) -> new TeamRegistrationView(row.getInt(1), row.getString(2)),
                tournamentId, submitter).stream().findFirst();
    }

    /** Đọc thời gian UTC dùng để kiểm cửa sổ đăng ký. */
    public LocalDateTime nowUtc() {
        return sql.queryForObject("SELECT SYSUTCDATETIME()", (row, index) -> row.getTimestamp(1).toLocalDateTime());
    }

    /** Tìm đội của một Customer trong giải. */
    public Optional<TeamRegistrationView> findRegistration(long tournamentId, long customerId) {
        return sql.query("""
                SELECT t.team_no, t.registration_status
                FROM dbo.team_member m
                JOIN dbo.team t ON t.tournament_id = m.tournament_id AND t.team_no = m.team_no
                WHERE m.tournament_id = ? AND m.customer_account_id = ?
                """, (row, index) -> new TeamRegistrationView(row.getInt(1), row.getString(2)),
                tournamentId, customerId).stream().findFirst();
    }

    /** Ghi đội đã xác nhận và hai thành viên của đội. */
    public TeamRegistrationView insertConfirmed(long tournamentId, long submitter, long partner, String name) {
        return insertConfirmed(tournamentId, submitter, submitter, null, partner, null, name);
    }

    /** Ghi người gửi và thông tin hai thành viên đã xác nhận. */
    public TeamRegistrationView insertConfirmed(long tournamentId, long submitter, long first, String firstName,
            long second, String secondName, String name) {
        int teamNo = sql.queryForObject("""
                SELECT COALESCE(MAX(team_no), 0) + 1 FROM dbo.team WHERE tournament_id = ?
                """, Integer.class, tournamentId);
        sql.update("""
                INSERT dbo.team (tournament_id, team_no, submitted_by_account_id, team_name, registration_status, submitted_at)
                VALUES (?, ?, ?, ?, 'confirmed', SYSUTCDATETIME())
                """, tournamentId, teamNo, submitter, name);
        sql.update("""
                INSERT dbo.team_member (tournament_id, customer_account_id, team_no, registration_name)
                VALUES (?, ?, ?, ?), (?, ?, ?, ?)
                """, tournamentId, first, teamNo, firstName, tournamentId, second, teamNo, secondName);
        return new TeamRegistrationView(teamNo, "confirmed");
    }
}
