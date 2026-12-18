package vn.edu.hsf302.pickleball.controller.booking;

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
import vn.edu.hsf302.pickleball.controller.BranchPicker;
import vn.edu.hsf302.pickleball.service.*;
import vn.edu.hsf302.pickleball.service.booking.*;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.dto.VenueApi.MaintenanceRequest;

@Controller
@HtmlPage
public class DeskPages {
    private final BranchPicker picker;
    private final VenueConfigurationService config;
    private final VenueOperationsService venues;
    private final BookingService bookings;
    private final RecurringBookingService series;
    private final BookingRetry retry;

    DeskPages(BranchPicker picker, VenueConfigurationService config, VenueOperationsService venues, BookingService bookings, RecurringBookingService series, BookingRetry retry) {
        this.picker = picker;
        this.config = config;
        this.venues = venues;
        this.bookings = bookings;
        this.series = series;
        this.retry = retry;
    }

    @GetMapping({"/ops/bookings","/ops/maintenance","/ops/schedule"})
    String day(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId,
               @RequestParam(required=false) LocalDate date,@RequestParam(defaultValue="0") int page,
               jakarta.servlet.http.HttpServletRequest request) {
        long branch = picker.choose(m,p,branchId);
        LocalDate day = date == null ? today() : date;
        m.addAttribute("date",day);
        var schedule = venues.courtSchedule(p.actor(),branch,day);
        m.addAttribute("schedule",schedule);
        if (request.getRequestURI().endsWith("/schedule")) return "ops/schedule";
        if (request.getRequestURI().endsWith("/maintenance")) {
            m.addAttribute("rows",venues.maintenance(p.actor(),branch,page(page,50)));
            return "ops/maintenance";
        }
        m.addAttribute("types",config.courtTypes(branch,page(0,100)).items());
        m.addAttribute("rows",bookings.branchDay(p.actor(),branch,day,page(page,50)));
        m.addAttribute("series",series.branch(p.actor(),branch,page(page,50)));
        return "ops/bookings";
    }

    @PostMapping("/ops/maintenance")
    Object maintain(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@ModelAttribute MaintenanceRequest form) {
        venues.scheduleMaintenance(p.actor(),branch(p,branchId),form);
        return go("/ops/maintenance?branchId=" + branchId + "&date=" + form.date());
    }

    @PostMapping("/ops/bookings")
    Object walkIn(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@ModelAttribute WalkInRequest form) {
        var b = retry.run(() -> bookings.createWalkIn(p.actor(),branch(p,branchId),form));
        return go("/ops/bookings?branchId=" + branchId + "&date=" + b.slot().date());
    }

    @PostMapping("/ops/bookings/{bookingId}/{action}")
    Object action(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,
            @PathVariable long bookingId,@PathVariable String action,@ModelAttribute CollectionRequest payment,
            @ModelAttribute ReplaceCourtRequest change,@RequestParam(required=false) Long reservationId) {
        long br = branch(p,branchId);
        var actor = p.actor();
        var b = retry.run(() -> switch(action) {
            case "collect" -> bookings.collect(actor,br,bookingId,payment);
            case "check-in" -> bookings.checkIn(actor,br,bookingId);
            case "start-use" -> bookings.startCourtUse(actor,br,bookingId);
            case "check-out" -> bookings.checkOut(actor,br,bookingId);
            case "no-show" -> bookings.markNoShow(actor,br,bookingId);
            case "replace-court" -> bookings.replaceCourt(actor,br,bookingId,change);
            case "cancel" -> bookings.cancel(actor,bookingId,new CancelRequest("Nhân viên hủy tại quầy"));
            case "end-coach" -> {
                if (reservationId == null) throw ContractException.validation("Thiếu lượt HLV.");
                yield bookings.endCoach(actor,br,bookingId,reservationId);
            }
            default -> throw ContractException.notFound();
        });
        return go("/ops/bookings?branchId=" + b.branchId() + "&date=" + b.slot().date());
    }
}
