package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.tournament.*;
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;
import vn.edu.hsf302.pickleball.dto.tournament.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

@Controller
@HtmlPage
class TournamentPages {
    private final BranchPicker picker;
    private final TournamentService tournaments;
    private final TournamentMatches matches;
    private final TournamentRegistrationService teams;
    private final VenueConfigurationService config;

    TournamentPages(BranchPicker picker, TournamentService tournaments, TournamentMatches matches, TournamentRegistrationService teams, VenueConfigurationService config) {
        this.picker = picker;
        this.tournaments = tournaments;
        this.matches = matches;
        this.teams = teams;
        this.config = config;
    }

    @GetMapping({"/tournaments","/admin/tournaments","/ops/tournaments"})
    String list(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(defaultValue="0") int page,
                @RequestParam(required=false) Long branchId,jakarta.servlet.http.HttpServletRequest request) {
        String mode = request.getRequestURI().substring(request.getContextPath().length());
        m.addAttribute("mode",mode);
        m.addAttribute("rows",mode.equals("/tournaments") ? tournaments.listPublished(visitor(p),page(page,50))
                : tournaments.listManaged(p.actor(),picker.choose(m,p,branchId),page(page,50)));
        return "event/list";
    }

    @GetMapping({"/tournaments/{eventId}","/ops/tournaments/{eventId}"})
    String detail(Model m,@AuthenticationPrincipal AccountPrincipal p,@PathVariable long eventId,
                  @RequestParam(required=false) Long branchId,jakarta.servlet.http.HttpServletRequest request) {
        boolean ops = request.getRequestURI().startsWith(request.getContextPath()+"/ops/");
        if (ops) {
            long br = picker.choose(m,p,branchId);
            m.addAttribute("event",tournaments.readManaged(p.actor(),br,eventId));
            m.addAttribute("courts",config.courts(br,page(0,100)).items());
        } else {
            m.addAttribute("event",tournaments.readPublished(visitor(p),eventId));
            if (p != null && "customer".equals(p.actor().role())) {
                teams.readOwnRegistration(p.actor(),eventId).ifPresent(team -> m.addAttribute("team",team));
            }
        }
        m.addAttribute("ops",ops);
        m.addAttribute("matches",matches.read(eventId));
        return "event/detail";
    }

    @PostMapping("/tournaments/{eventId}/teams")
    Object team(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long eventId,
                @RequestParam(defaultValue="") String teamName,@RequestParam String partnerPhone) {
        vn.edu.hsf302.pickleball.support.PhoneValidation.requireValid(partnerPhone);
        teams.registerTeam(p.actor(),eventId,new TeamRequest(teamName,null,null,partnerPhone));
        return go("/tournaments/" + eventId);
    }

    @PostMapping("/admin/tournaments")
    Object save(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@RequestParam(required=false) Long eventId,
                @RequestParam(required=false) LocalDateTime registrationStart,@RequestParam(required=false) LocalDateTime registrationEnd,
                @RequestParam int maxTeams,@RequestParam(required=false) String prizeDescription) {
        tournaments.saveTournament(p.actor(),branchId,eventId,new TournamentRequest(
                registrationStart == null ? null : registrationStart.atZone(VenueSlot.ZONE).toInstant(),
                registrationEnd == null ? null : registrationEnd.atZone(VenueSlot.ZONE).toInstant(),
                maxTeams,prizeDescription));
        return go("/admin/tournaments?branchId=" + branchId);
    }

    @PostMapping("/admin/tournaments/{eventId}")
    Object publish(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,
                   @PathVariable long eventId,@RequestParam String action) {
        if ("publish".equals(action)) tournaments.publishTournament(p.actor(),branchId,eventId);
        else if ("delete".equals(action)) tournaments.deleteTournament(p.actor(),branchId,eventId);
        else throw ContractException.notFound();
        return go("/admin/tournaments?branchId=" + branchId);
    }

    @PostMapping("/ops/tournaments/{eventId}")
    Object manage(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,
                  @PathVariable long eventId,@RequestParam String action) {
        long br = branch(p,branchId);
        if ("bracket".equals(action)) matches.build(p.actor(),br,eventId);
        else if ("close".equals(action)) tournaments.closeRegistration(p.actor(),br,eventId);
        else throw ContractException.notFound();
        return go("/ops/tournaments/" + eventId + "?branchId=" + br);
    }

    @PostMapping("/ops/tournaments/{eventId}/{match}")
    Object schedule(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long eventId,@PathVariable int match,
                    @RequestParam long branchId,@RequestParam long courtId,@RequestParam LocalDate date,
                    @RequestParam String startTime,@RequestParam String endTime) {
        matches.schedule(p.actor(),branch(p,branchId),eventId,match,courtId,slot(date,startTime,endTime));
        return go("/ops/tournaments/" + eventId + "?branchId=" + branchId);
    }

    @PostMapping("/ops/tournaments/{eventId}/{match}/result")
    Object result(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long eventId,@PathVariable int match,
                  @RequestParam long branchId,@RequestParam int winnerTeamNo,@RequestParam String score) {
        matches.record(p.actor(),branch(p,branchId),eventId,match,winnerTeamNo,score);
        return go("/ops/tournaments/" + eventId + "?branchId=" + branchId);
    }
}
