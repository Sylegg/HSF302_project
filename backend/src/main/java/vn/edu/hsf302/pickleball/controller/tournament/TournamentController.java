package vn.edu.hsf302.pickleball.controller.tournament;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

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
import vn.edu.hsf302.pickleball.dto.tournament.TournamentRequest;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView;
import vn.edu.hsf302.pickleball.service.tournament.TournamentService;

@RestController
@RequestMapping("/api/v1")
public class TournamentController {
    private static final String ADMIN = "/admin/branches/{branchId}/tournaments";
    private static final String OPS = "/ops/branches/{branchId}/tournaments";
    private final TournamentService service;

    /** Khởi tạo controller quản lý giải đấu. */
    public TournamentController(TournamentService service) {
        this.service = service;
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
        return service.readManaged(principal.actor(), id(branchId), id(tournamentId));
    }

    /** Đóng đăng ký giải đấu. */
    @PostMapping(OPS + "/{tournamentId}/close-registration")
    TournamentView close(@AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable String branchId,
            @PathVariable String tournamentId) {
        return service.closeRegistration(principal.actor(), id(branchId), id(tournamentId));
    }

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
        return service.readPublished(guestOrActor(principal), id(tournamentId));
    }

}
