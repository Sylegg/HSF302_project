package vn.edu.hsf302.pickleball.dto.tournament;

import java.time.Instant;
import java.util.List;

public record TournamentView(String tournamentId, String branchId, String status, int maxTeams,
                             Instant registrationStart, Instant registrationEnd,
                             String prizeDescription, List<MatchView> matches) {
    /** Tạo DTO với danh sách trận đấu bất biến. */
    public TournamentView {
        matches = List.copyOf(matches);
    }

    public record MatchView(int matchNo, int roundNo, List<Integer> teamNos,
                            Instant startsAt, Instant endsAt, String status,
                            Integer winnerTeamNo, String score, String courtCode) {}
}
