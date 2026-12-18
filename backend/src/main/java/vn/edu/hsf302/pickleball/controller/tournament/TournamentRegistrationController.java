package vn.edu.hsf302.pickleball.controller.tournament;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRequest;
import vn.edu.hsf302.pickleball.service.tournament.TournamentRegistrationService;
import vn.edu.hsf302.pickleball.service.tournament.TournamentService;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/tournaments/{tournamentId}")
class TournamentRegistrationController {
    private final TournamentRegistrationService service;
    private final TournamentService tournaments;

    /** Khởi tạo controller đăng ký đội. */
    TournamentRegistrationController(TournamentRegistrationService service, TournamentService tournaments) {
        this.service = service;
        this.tournaments = tournaments;
    }

    /** Gửi đăng ký đội đôi. */
    @PostMapping("/teams")
    @ResponseStatus(HttpStatus.CREATED)
    TeamRegistrationView register(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String tournamentId, @RequestBody TeamRequest request) {
        return service.registerTeam(principal.actor(), id(tournamentId), request);
    }

    /** Đọc kết quả đăng ký đội của Customer. */
    @GetMapping("/team-registration")
    ResponseEntity<TeamRegistrationView> ownRegistration(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String tournamentId) {
        var actor = principal.actor();
        long tournament = id(tournamentId);
        var registration = service.readOwnRegistration(actor, tournament);
        if (registration.isPresent()) {
            return ResponseEntity.ok(registration.get());
        }
        tournaments.readPublished(actor, tournament);
        return ResponseEntity.noContent().build();
    }
}
