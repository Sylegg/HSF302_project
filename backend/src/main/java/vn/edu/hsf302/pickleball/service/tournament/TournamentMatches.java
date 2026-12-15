package vn.edu.hsf302.pickleball.service.tournament;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView.MatchView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.service.CourtSchedule;

@Service
public class TournamentMatches {
    private final JdbcTemplate jdbc;
    private final TournamentRepository tournaments;
    private final CourtSchedule courts;

    /** Khởi tạo dịch vụ vận hành nhánh và lịch thi đấu. */
    public TournamentMatches(JdbcTemplate jdbc, TournamentRepository tournaments, CourtSchedule courts) {
        this.jdbc = jdbc;
        this.tournaments = tournaments;
        this.courts = courts;
    }

    /** Sinh nhánh loại trực tiếp và chuyển các đội có BYE thẳng vào vòng sau. */
    @Transactional
    public void build(Actor actor, long branch, long tournament) {
        authorize(actor, branch);
        var event = tournaments.findForUpdate(tournament, branch).orElseThrow(ContractException::notFound);
        if (!read(tournament).isEmpty()) {
            return;
        }
        if (!"registration_closed".equals(event.getStatus())) {
            throw ContractException.stateConflict("Giải phải đóng đăng ký trước khi xếp nhánh.");
        }
        var teams = jdbc.queryForList("""
                SELECT team_no FROM dbo.team
                WHERE tournament_id = ? AND registration_status = 'confirmed' ORDER BY team_no
                """, Integer.class, tournament);
        if (teams.size() < 2) {
            throw ContractException.stateConflict("Cần ít nhất hai đội đã xác nhận.");
        }
        int width = 1;
        while (width < teams.size()) {
            width *= 2;
        }
        int pairs = teams.size() - width / 2;
        int next = 1;
        List<Source> sources = new ArrayList<>();
        for (int index = 0; index < width / 2; index++) {
            int team = teams.get(index);
            if (index < pairs) {
                int match = next++;
                insertMatch(tournament, match, 1);
                place(tournament, match, 1, team);
                place(tournament, match, 2, teams.get(teams.size() - 1 - index));
                sources.add(new Source(match, null));
            } else {
                sources.add(new Source(null, team));
            }
        }
        for (int round = 2; sources.size() > 1; round++) {
            List<Source> parents = new ArrayList<>();
            for (int index = 0; index < sources.size(); index += 2) {
                int match = next++;
                insertMatch(tournament, match, round);
                link(tournament, match, 1, sources.get(index));
                link(tournament, match, 2, sources.get(index + 1));
                parents.add(new Source(match, null));
            }
            sources = parents;
        }
        event.startMatches();
    }

    private record Assignment(long allocation, long court) {}

    private List<Assignment> assigned(long tournament, int match) {
        return jdbc.query("""
                SELECT allocation_id, court_id FROM dbo.court_allocation
                WHERE match_tournament_id = ? AND match_no = ? AND allocation_status = 'allocated'
                ORDER BY allocation_id
                """, (r,i) -> new Assignment(r.getLong(1), r.getLong(2)), tournament, match);
    }

    /** Giữ sân cho trận có đủ đội, đồng thời kiểm tra trùng lịch người chơi. */
    @Transactional
    public MatchView schedule(Actor actor, long branch, long tournament, int match, long court, VenueSlot slot) {
        authorize(actor, branch);
        var selection = new CourtSchedule.SpecificCourts(List.of(court));
        var old = assigned(tournament, match);
        var ids = new java.util.TreeSet<Long>();
        ids.add(court);
        old.forEach(a -> ids.add(a.court()));
        var decision = courts.lock(branch, List.of(new CourtSchedule.SpecificCourts(List.copyOf(ids))));
        var event = tournaments.findForUpdate(tournament, branch).orElseThrow(ContractException::notFound);
        MatchView current = match(tournament, match);
        boolean moving = "scheduled".equals(current.status()) && current.startsAt() != null
                && current.startsAt().isAfter(decision.nowUtc().toInstant(ZoneOffset.UTC)) && old.size() == 1;
        if (!old.equals(assigned(tournament, match))) {
            throw ContractException.stateConflict("Sân của trận vừa thay đổi. Hãy tải lại nhánh đấu trước khi xếp lịch.");
        }
        if (!"in_progress".equals(event.getStatus())) {
            throw ContractException.stateConflict("Giải phải ở trạng thái Đang diễn ra mới được xếp lịch trận.");
        }
        if (current.teamNos().size() != 2) {
            throw ContractException.stateConflict("Trận cần có đủ hai đội. Hãy ghi kết quả các trận trước để xác định đội vào vòng.");
        }
        if (!slot.utcStart().isAfter(decision.nowUtc())) {
            throw ContractException.stateConflict("Giờ bắt đầu của lịch mới phải ở tương lai.");
        }
        if (!(moving || ("unscheduled".equals(current.status()) && old.isEmpty()))) {
            if ("scheduled".equals(current.status()) && current.startsAt() != null
                    && !current.startsAt().isAfter(decision.nowUtc().toInstant(ZoneOffset.UTC))) {
                throw ContractException.stateConflict("Lịch hiện tại đã đến giờ thi đấu. Trận không thể đổi lịch.");
            }
            throw ContractException.stateConflict("Trạng thái trận hoặc sân đã phân đã thay đổi. Hãy tải lại nhánh đấu.");
        }
        var players = jdbc.queryForList("""
                SELECT a.account_id FROM dbo.account a WITH (UPDLOCK, HOLDLOCK)
                WHERE a.account_id IN (
                    SELECT p.customer_account_id FROM dbo.team_member p JOIN dbo.match_team t
                      ON t.tournament_id = p.tournament_id AND t.team_no = p.team_no
                    WHERE t.tournament_id = ? AND t.match_no = ?
                ) ORDER BY a.account_id
                """, Long.class, tournament, match);
        for (long player : players) {
            Integer busy = jdbc.queryForObject("""
                    SELECT COUNT(*) FROM dbo.team_member p JOIN dbo.match_team t
                      ON t.tournament_id = p.tournament_id AND t.team_no = p.team_no
                    JOIN dbo.tournament_matches m ON m.tournament_id = t.tournament_id AND m.match_no = t.match_no
                    WHERE p.customer_account_id = ? AND m.match_status IN ('scheduled', 'in_play')
                      AND NOT (m.tournament_id = ? AND m.match_no = ?)
                      AND m.scheduled_start < ? AND m.scheduled_end > ?
                    """, Integer.class, player, tournament, match, slot.utcEnd(), slot.utcStart());
            if (busy != null && busy > 0) {
                throw ContractException.stateConflict("Một người chơi của hai đội đã có trận trùng giờ. Hãy chọn khung giờ khác.");
            }
        }
        if (moving) courts.release(decision, List.of(old.getFirst().allocation()));
        courts.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot,
                new CourtSchedule.Match(tournament, match), selection)));
        jdbc.update("""
                UPDATE dbo.tournament_matches SET match_status = 'scheduled', scheduled_start = ?, scheduled_end = ?
                WHERE tournament_id = ? AND match_no = ?
                """, slot.utcStart(), slot.utcEnd(), tournament, match);
        return match(tournament, match);
    }

    /** Lưu revision điểm và cập nhật đúng một vị trí tiến vòng trong cùng giao dịch. */
    @Transactional
    public MatchView record(Actor actor, long branch, long tournament, int match, int winner, String score) {
        authorize(actor, branch);
        var event = tournaments.findForUpdate(tournament, branch).orElseThrow(ContractException::notFound);
        MatchView current = match(tournament, match);
        if ("scheduled".equals(current.status()) && (current.startsAt() == null || current.startsAt().isAfter(
                jdbc.queryForObject("SELECT SYSUTCDATETIME()", LocalDateTime.class).toInstant(ZoneOffset.UTC)))) {
            throw ContractException.stateConflict("Chưa đến giờ thi đấu.");
        }
        if (score == null || score.isBlank() || score.length() > 1000) {
            throw ContractException.validation("Nhập tỉ số từ 1 đến 1.000 ký tự.");
        }
        if (!current.teamNos().contains(winner)) {
            throw ContractException.validation("Đội thắng phải là một trong hai đội của trận này.");
        }
        score = score.strip();
        if (Objects.equals(current.winnerTeamNo(), winner) && score.equals(current.score())) {
            return current;
        }
        if (!List.of("scheduled", "in_play", "result_recorded", "finalized").contains(current.status())) {
            throw ContractException.stateConflict("Hãy xếp lịch và đợi đến giờ bắt đầu trước khi ghi kết quả.");
        }
        var destinations = jdbc.query("""
                SELECT target_match_no, target_slot FROM dbo.match_progression
                WHERE tournament_id = ? AND source_match_no = ?
                """, (row, index) -> new Destination(row.getInt(1), row.getInt(2)), tournament, match);
        for (var target : destinations) {
            if (!Objects.equals(current.winnerTeamNo(), winner)) {
                if (!"unscheduled".equals(match(tournament, target.match()).status())) {
                    throw ContractException.stateConflict("Không thể đổi đội thắng vì trận tiếp theo #" + target.match()
                            + " đã có lịch hoặc kết quả.");
                }
                jdbc.update("DELETE FROM dbo.match_team WHERE tournament_id = ? AND match_no = ? AND team_slot = ?",
                        tournament, target.match(), target.slot());
                place(tournament, target.match(), target.slot(), winner);
            }
        }
        int revision = jdbc.queryForObject("""
                SELECT COALESCE(MAX(revision_no), 0) + 1 FROM dbo.match_result_revision
                WHERE tournament_id = ? AND match_no = ?
                """, Integer.class, tournament, match);
        jdbc.update("UPDATE dbo.match_result_revision SET is_current = 0 WHERE tournament_id = ? AND match_no = ? AND is_current = 1",
                tournament, match);
        jdbc.update("""
                INSERT dbo.match_result_revision
                    (tournament_id, match_no, revision_no, winner_team_no, recorded_by_account_id,
                     score_description, recorded_at, is_current)
                VALUES (?, ?, ?, ?, ?, ?, SYSUTCDATETIME(), 1)
                """, tournament, match, revision, winner, actor.accountId(), score);
        jdbc.update("UPDATE dbo.tournament_matches SET match_status = 'result_recorded' WHERE tournament_id = ? AND match_no = ?",
                tournament, match);
        if (destinations.isEmpty()) {
            event.completeMatches();
        }
        return match(tournament, match);
    }

    /** Đọc các trận và revision hiện hành để hiển thị chi tiết giải. */
    public List<MatchView> read(long tournament) {
        var rows = jdbc.query("""
                SELECT m.match_no, m.round_no, m.scheduled_start, m.scheduled_end, m.match_status,
                    r.winner_team_no, r.score_description,
                    (SELECT TOP (1) c.court_code FROM dbo.court_allocation a JOIN dbo.court c ON c.court_id=a.court_id
                     WHERE a.match_tournament_id=m.tournament_id AND a.match_no=m.match_no
                       AND a.allocation_status IN ('allocated','in_use','released') ORDER BY a.allocation_id DESC)
                FROM dbo.tournament_matches m LEFT JOIN dbo.match_result_revision r
                  ON r.tournament_id = m.tournament_id AND r.match_no = m.match_no AND r.is_current = 1
                WHERE m.tournament_id = ? ORDER BY m.round_no, m.match_no
                """, (row, index) -> new MatchView(row.getInt(1), row.getInt(2), List.of(),
                row.getTimestamp(3) == null ? null : row.getObject(3, LocalDateTime.class).toInstant(ZoneOffset.UTC),
                row.getTimestamp(4) == null ? null : row.getObject(4, LocalDateTime.class).toInstant(ZoneOffset.UTC),
                row.getString(5), row.getObject(6, Integer.class), row.getString(7), row.getString(8)), tournament);
        return rows.stream().map(row -> new MatchView(row.matchNo(), row.roundNo(),
                jdbc.queryForList("SELECT team_no FROM dbo.match_team WHERE tournament_id = ? AND match_no = ? ORDER BY team_slot",
                        Integer.class, tournament, row.matchNo()), row.startsAt(), row.endsAt(),
                row.status(), row.winnerTeamNo(), row.score(), row.courtCode())).toList();
    }

    /** Lấy trận trong đúng giải đã yêu cầu. */
    private MatchView match(long tournament, int match) {
        return read(tournament).stream().filter(row -> row.matchNo() == match).findFirst()
                .orElseThrow(ContractException::notFound);
    }

    /** Ghi bản ghi trận trước khi tạo các suất tham gia. */
    private void insertMatch(long tournament, int match, int round) {
        jdbc.update("INSERT dbo.tournament_matches (tournament_id, match_no, round_no, match_status) VALUES (?, ?, ?, 'unscheduled')",
                tournament, match, round);
    }

    /** Ghi đội vào một vị trí cụ thể trong trận. */
    private void place(long tournament, int match, int slot, int team) {
        jdbc.update("INSERT dbo.match_team (tournament_id, match_no, team_slot, team_no) VALUES (?, ?, ?, ?)",
                tournament, match, slot, team);
    }

    /** Liên kết nguồn tiến vòng và điền sẵn đội được BYE. */
    private void link(long tournament, int match, int slot, Source source) {
        jdbc.update("""
                INSERT dbo.match_progression (tournament_id, target_match_no, target_slot, source_match_no, bye_team_no)
                VALUES (?, ?, ?, ?, ?)
                """, tournament, match, slot, source.match(), source.team());
        if (source.team() != null) {
            place(tournament, match, slot, source.team());
        }
    }

    /** Kiểm quyền vận hành giải theo chi nhánh từ phiên đăng nhập. */
    private static void authorize(Actor actor, long branch) {
        if (actor == null || !("admin".equals(actor.role()) ||
                ("staff".equals(actor.role()) && Objects.equals(actor.staffBranchId(), branch)))) {
            throw new AccessDeniedException("Không có quyền vận hành giải tại chi nhánh.");
        }
    }

    private record Source(Integer match, Integer team) {}
    private record Destination(int match, int slot) {}
}
