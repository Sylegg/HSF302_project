package vn.edu.hsf302.pickleball.service.tournament;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView.MatchView;
import vn.edu.hsf302.pickleball.entity.tournament.Tournament;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.service.CourtSchedule;

class TournamentMatchesTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final TournamentRepository tournaments = mock(TournamentRepository.class);
    private final CourtSchedule courts = mock(CourtSchedule.class);
    private final TournamentMatches matches = new TournamentMatches(jdbc, tournaments, courts);

    /** Kiểm tra ba đội sinh hai trận và đội BYE vào chung kết mà không giữ sân. */
    @Test
    void buildsThreeTeamBracketWithOneBye() {
        Tournament tournament = new Tournament(7, 9);
        tournament.closeRegistration();
        when(tournaments.findForUpdate(12, 7)).thenReturn(Optional.of(tournament));
        when(jdbc.queryForList(anyString(), eq(Integer.class), eq(12L))).thenReturn(List.of(1, 2, 3));

        matches.build(new Actor(9, "staff", 7L), 7, 12);

        String insert = "INSERT dbo.tournament_matches (tournament_id, match_no, round_no, match_status) VALUES (?, ?, ?, 'unscheduled')";
        verify(jdbc).update(insert, 12L, 1, 1);
        verify(jdbc).update(insert, 12L, 2, 2);
        verify(jdbc).update(eq("INSERT dbo.match_team (tournament_id, match_no, team_slot, team_no) VALUES (?, ?, ?, ?)"),
                eq(12L), eq(2), eq(2), anyInt());
        verifyNoInteractions(courts);
        assertEquals("in_progress", tournament.getStatus());
    }

    @Test
    void sixTeamsFillFourFirstRoundSlotsAndTwoByesWithoutDuplicates() {
        Tournament tournament = new Tournament(7, 9);
        tournament.closeRegistration();
        var teams = List.of(1, 2, 3, 4, 5, 6);
        when(tournaments.findForUpdate(12, 7)).thenReturn(Optional.of(tournament));
        when(jdbc.queryForList(anyString(), eq(Integer.class), eq(12L))).thenReturn(teams);

        matches.build(new Actor(9, "staff", 7L), 7, 12);

        var team = ArgumentCaptor.forClass(Integer.class);
        var match = ArgumentCaptor.forClass(Integer.class);
        verify(jdbc, times(6)).update(eq("INSERT dbo.match_team (tournament_id, match_no, team_slot, team_no) VALUES (?, ?, ?, ?)"),
                eq(12L), match.capture(), anyInt(), team.capture());
        assertEquals(teams, team.getAllValues().stream().sorted().toList());
        assertEquals(List.of(1, 1, 2, 2, 4, 4), match.getAllValues());
    }

    @Test
    void existingBracketIsNeverRedrawn() {
        var service = spy(matches);
        when(tournaments.findForUpdate(12, 7)).thenReturn(Optional.of(new Tournament(7, 9)));
        doReturn(List.of(mock(MatchView.class)))
                .when(service).read(12L);

        service.build(new Actor(9, "staff", 7L), 7, 12);

        verifyNoInteractions(jdbc, courts);
    }
}
