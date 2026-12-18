package vn.edu.hsf302.pickleball.controller.tournament;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import java.time.LocalDate;
import java.time.LocalTime;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentRequest;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView.MatchView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.tournament.TournamentMatches;
import vn.edu.hsf302.pickleball.service.tournament.TournamentService;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
public class TournamentController {
    private static final String ADMIN = "/admin/branches/{branchId}/tournaments";
    private static final String OPS = "/ops/branches/{branchId}/tournaments";
    private final TournamentService service;
    private final TournamentMatches matches;

    /** Khởi tạo controller quản lý giải đấu. */
    public TournamentController(TournamentService service, TournamentMatches matches) {
        this.service = service;
        this.matches = matches;
    }

    /** Liệt kê giải của chi nhánh cho Admin. */
    @GetMapping(ADMIN)
    PageView<TournamentView> listAdmin(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.listManaged(principal.actor(), id(branchId), page(page, size));
    }

    /** Liệt kê giải của chi nhánh cho bộ phận vận hành. */
    @GetMapping(OPS)
    PageView<TournamentView> listOps(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.listManaged(principal.actor(), id(branchId), page(page, size));
    }

    /** Tạo giải đấu ở trạng thái nháp. */
    @PostMapping(ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    TournamentView create(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @RequestBody TournamentRequest request) {
        return service.saveTournament(principal.actor(), id(branchId), null, request);
    }

    /** Cập nhật cấu hình giải. */
    @PutMapping(ADMIN + "/{tournamentId}")
    TournamentView update(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId,
            @RequestBody TournamentRequest request) {
        return service.saveTournament(principal.actor(), id(branchId), id(tournamentId), request);
    }

    /** Xóa giải nháp hoặc giải đã đóng đăng ký. */
    @DeleteMapping(ADMIN + "/{tournamentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId) {
        service.deleteTournament(principal.actor(), id(branchId), id(tournamentId));
    }

    /** Công bố giải đấu. */
    @PostMapping(ADMIN + "/{tournamentId}/publish")
    TournamentView publish(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId) {
        return service.publishTournament(principal.actor(), id(branchId), id(tournamentId));
    }

    /** Xem chi tiết giải để vận hành. */
    @GetMapping(OPS + "/{tournamentId}")
    TournamentView managed(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId) {
        return withMatches(service.readManaged(principal.actor(), id(branchId), id(tournamentId)));
    }

    /** Đóng đăng ký giải đấu. */
    @PostMapping(OPS + "/{tournamentId}/close-registration")
    TournamentView close(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId) {
        return service.closeRegistration(principal.actor(), id(branchId), id(tournamentId));
    }

    /** Xếp nhánh giải đã đóng đăng ký. */
    @PostMapping(OPS + "/{tournamentId}/bracket")
    TournamentView buildBracket(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
            @PathVariable String tournamentId) {
        matches.build(principal.actor(), id(branchId), id(tournamentId));
        return managed(principal, branchId, tournamentId);
    }

    /** Xếp trận lên một sân và khung giờ địa phương. */
    @PostMapping(OPS + "/{tournamentId}/matches/{matchNo}/schedule")
    MatchView scheduleMatch(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
            @PathVariable String tournamentId, @PathVariable int matchNo, @RequestBody ScheduleRequest request) {
        if (request.date() == null || request.startTime() == null || request.endTime() == null) {
            throw ContractException.validation("Cần ngày và đủ hai mốc giờ.");
        }
        return matches.schedule(principal.actor(), id(branchId), id(tournamentId), matchNo, id(request.courtId()),
                new VenueSlot(request.date().atTime(request.startTime()), request.date().atTime(request.endTime())));
    }

    /** Ghi điểm và đội thắng của một trận. */
    @PostMapping(OPS + "/{tournamentId}/matches/{matchNo}/result")
    MatchView recordMatch(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
            @PathVariable String tournamentId, @PathVariable int matchNo, @RequestBody ResultRequest request) {
        return matches.record(principal.actor(), id(branchId), id(tournamentId), matchNo,
                request.winnerTeamNo(), request.score());
    }

    /** Gắn nhánh đấu vào chi tiết giải đã được kiểm quyền. */
    private TournamentView withMatches(TournamentView event) {
        return new TournamentView(event.tournamentId(), event.branchId(), event.status(), event.maxTeams(),
                event.registrationStart(), event.registrationEnd(), event.prizeDescription(), matches.read(id(event.tournamentId())));
    }

    /** Tạo ngữ cảnh khách khi đọc giải công khai. */
    private static Actor guestOrActor(AccountPrincipal principal) {
        return principal != null ? principal.actor() : new Actor(0L, "customer", null);
    }

    /** Liệt kê các giải đã công bố. */
    @GetMapping("/tournaments")
    PageView<TournamentView> published(@AuthenticationPrincipal AccountPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.listPublished(guestOrActor(principal), page(page, size));
    }

    /** Xem chi tiết giải đã công bố. */
    @GetMapping("/tournaments/{tournamentId}")
    TournamentView publishedDetail(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String tournamentId) {
        return withMatches(service.readPublished(guestOrActor(principal), id(tournamentId)));
    }

    record ScheduleRequest(String courtId, LocalDate date, LocalTime startTime, LocalTime endTime) {}
    record ResultRequest(int winnerTeamNo, String score) {}
}
