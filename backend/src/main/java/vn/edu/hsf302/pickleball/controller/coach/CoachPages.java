package vn.edu.hsf302.pickleball.controller.coach;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.controller.BranchPicker;
import vn.edu.hsf302.pickleball.service.coach.*;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;

@Controller
@HtmlPage
public class CoachPages {
    // Form của cổng huấn luyện viên (chuyển từ CoachPortalController REST cũ).
    record Profile(@NotBlank @Size(min=2,max=100) String displayName,@Size(max=1000) String bio,
                   @Size(max=160) String specialization,@Min(0) @Max(80) Integer experienceYears) {}
    record Availability(List<Coaches.Hour> slots) {}

    private final BranchPicker picker;
    private final Coaches coaches;
    private final CoachPortal portal;
    private final AccountService accounts;
    private final CoachReminderService reminders;

    CoachPages(BranchPicker picker, Coaches coaches, CoachPortal portal, AccountService accounts,
               CoachReminderService reminders) {
        this.picker = picker;
        this.coaches = coaches;
        this.portal = portal;
        this.accounts = accounts;
        this.reminders = reminders;
    }

    @GetMapping({"/admin/coaches","/ops/coaches"})
    String manage(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId,
                  @RequestParam(defaultValue="0") int page) {
        long br = picker.choose(m,p,branchId);
        m.addAttribute("rows",coaches.list(p.actor(),br,page(page,50)));
        return "coach/manage";
    }

    @PostMapping("/admin/coaches")
    Object save(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@RequestParam(required=false) Long coachId,
                @Valid @ModelAttribute Coaches.Profile form) {
        coaches.save(p.actor(),branchId,coachId,form);
        return go("/admin/coaches?branchId=" + branchId);
    }

    // Thay cho endpoint REST cũ POST /api/v1/admin/coaches/reminders/send-tomorrow.
    @PostMapping("/admin/coaches/reminders")
    Object sendReminders(@RequestParam long branchId,
                         org.springframework.web.servlet.mvc.support.RedirectAttributes flash) {
        var run = reminders.sendTomorrow();
        flash.addFlashAttribute("notice", "Nhắc lịch ngày " + run.date() + ": đã gửi " + run.sent()
                + ", bỏ qua " + run.skipped() + ", lỗi " + run.failed() + ".");
        return go("/admin/coaches?branchId=" + branchId);
    }

    @PostMapping("/admin/coaches/{coachId}/transfer")
    Object transfer(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@PathVariable long coachId,
                    @RequestParam long destinationId) {
        coaches.transfer(p.actor(),branchId,coachId,destinationId);
        return go("/admin/coaches?branchId=" + destinationId);
    }

    @PostMapping("/admin/coaches/{coachId}/invite")
    Object invite(@PathVariable long coachId,@RequestParam long branchId,@Valid @ModelAttribute RegisterRequest form) {
        accounts.provisionCoach(coachId,form);
        return go("/admin/coaches?branchId=" + branchId);
    }

    @PostMapping("/admin/coaches/{coachId}/reissue")
    Object reissue(@PathVariable long coachId,@RequestParam long branchId) {
        accounts.reissueCoachPassword(coachId);
        return go("/admin/coaches?branchId=" + branchId);
    }

    @PostMapping("/admin/coaches/{coachId}/avatar")
    Object upload(@PathVariable long coachId,@RequestParam long branchId,@RequestParam MultipartFile file) {
        portal.avatar(coachId,file);
        return go("/admin/coaches?branchId=" + branchId);
    }

    @PostMapping("/ops/coaches/{coachId}/availability")
    Object hours(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long coachId,@RequestParam long branchId,
                 @ModelAttribute Availability form) {
        coaches.availability(p.actor(),branch(p,branchId),coachId,form.slots());
        return go("/ops/coaches?branchId=" + branchId);
    }

    @GetMapping({"/coach","/coach/","/coach/profile","/coach/schedule","/coach/history","/coach/statistics","/coach/stats","/coach/availability"})
    String portal(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) LocalDate fromDate,
                  @RequestParam(required=false) LocalDate toDate,@RequestParam(defaultValue="day") String granularity,
                  @RequestParam(defaultValue="0") int page,jakarta.servlet.http.HttpServletRequest request) {
        String path = request.getRequestURI();
        String tab = path.substring(path.lastIndexOf('/')+1);
        if (tab.isEmpty()) tab = "coach";
        m.addAttribute("tab",tab);
        m.addAttribute("profile",portal.profile(p.accountId()));
        var from = fromDate == null ? today().withDayOfMonth(1) : fromDate;
        var to = toDate == null ? from.plusMonths(1).minusDays(1) : toDate;
        m.addAttribute("from",from);
        m.addAttribute("to",to);
        m.addAttribute("unit",granularity);
        switch(tab) {
            case "coach" -> {
                m.addAttribute("updates",portal.updates(p.coachId()));
                m.addAttribute("sessions",portal.next(p.coachId()));
            }
            case "availability" -> m.addAttribute("slots",coaches.ownAvailability(p.accountId(),p.coachId()));
            case "schedule","history" -> m.addAttribute("rows",portal.sessions(p.coachId(),tab,from,to,page,50));
            case "statistics","stats" -> m.addAttribute("stats",portal.stats(p.coachId(),from,to,granularity));
        }
        return "coach/portal";
    }

    @PostMapping("/coach/profile")
    Object update(@AuthenticationPrincipal AccountPrincipal p,@Valid @ModelAttribute Profile form) {
        portal.updateProfile(p.accountId(),p.coachId(),form.displayName(),form.bio(),form.specialization(),form.experienceYears());
        return go("/coach/profile");
    }

    @PostMapping("/coach/avatar")
    Object avatar(@AuthenticationPrincipal AccountPrincipal p,@RequestParam MultipartFile file) {
        portal.avatar(p.coachId(),file);
        return go("/coach/profile");
    }

    @PostMapping("/coach/availability")
    Object ownHours(@AuthenticationPrincipal AccountPrincipal p,@ModelAttribute Availability form) {
        coaches.updateOwnAvailability(p.accountId(),p.coachId(),form.slots());
        return go("/coach/availability");
    }
}
