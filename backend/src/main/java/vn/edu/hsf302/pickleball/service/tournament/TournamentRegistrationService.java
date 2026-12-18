package vn.edu.hsf302.pickleball.service.tournament;

import java.util.Optional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRequest;

public interface TournamentRegistrationService {
    /** Đăng ký một đội đôi vào giải đang mở. */
    TeamRegistrationView registerTeam(Actor actor, long tournamentId, TeamRequest request);

    /** Đọc kết quả đăng ký của chính Customer. */
    Optional<TeamRegistrationView> readOwnRegistration(Actor actor, long tournamentId);
}
