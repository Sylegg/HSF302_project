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
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;
import vn.edu.hsf302.pickleball.service.booking.*;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;

@Controller
@HtmlPage
public class SeriesPages {
    private final BranchPicker picker;
    private final VenueConfigurationService config;
    private final RecurringBookingService series;
    private final BookingSelections selections;
    private final BookingRetry retry;

    SeriesPages(BranchPicker picker, VenueConfigurationService config, RecurringBookingService series, BookingSelections selections, BookingRetry retry) {
        this.picker = picker;
        this.config = config;
        this.series = series;
        this.selections = selections;
        this.retry = retry;
    }

    @GetMapping({"/recurring/new","/ops/bookings/recurring-preview"})
    String start(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId,
                 @RequestParam(required=false) String selectionId) {
        var choice = selectionId == null ? null : selections.require(selectionId,p.actor(),Instant.now());
        long br = picker.choose(m,p,choice == null ? branchId : Long.valueOf(choice.branchId()));
        var types = config.courtTypes(br,page(0,100)).items();
        m.addAttribute("types",types);
        if (choice != null) {
            m.addAttribute("type",types.stream().filter(t -> t.courtTypeId().equals(choice.courtTypeId()))
                    .findFirst().orElseThrow(ContractException::notFound));
            m.addAttribute("count",choice.courtCount());
            m.addAttribute("choice",choice);
        }
        return "booking/weekly";
    }

    @PostMapping({"/recurring/new","/ops/bookings/recurring-preview"})
    String preview(Model m,@AuthenticationPrincipal AccountPrincipal p,@ModelAttribute RecurringRequest input) {
        scope(p.actor(),id(input.branchId()));
        m.addAttribute("plan",input);
        m.addAttribute("preview",series.preview(p.actor(),input));
        return "booking/preview";
    }

    @PostMapping("/recurring/confirm")
    Object confirm(@AuthenticationPrincipal AccountPrincipal p,@ModelAttribute RecurringConfirmRequest input) {
        var result = retry.run(() -> series.confirm(p.actor(),input));
        return go("/recurring/" + result.seriesId());
    }

    @GetMapping({"/recurring/{seriesId:[0-9]+}","/ops/recurring/{seriesId:[0-9]+}"})
    String view(Model m,@AuthenticationPrincipal AccountPrincipal p,@PathVariable long seriesId) {
        m.addAttribute("s", series.get(p.actor(),seriesId));
        return "booking/series";
    }

    @PostMapping({"/recurring/{seriesId}/cancel","/ops/recurring/{seriesId}/cancel"})
    Object cancel(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long seriesId,
                  @RequestParam(required=false) Long occurrenceId,@ModelAttribute CancelRequest form) {
        retry.run(() -> occurrenceId == null ? series.cancelSeries(p.actor(),seriesId,form)
                : series.cancelOccurrence(p.actor(),seriesId,occurrenceId,form));
        return go(("customer".equals(p.actor().role()) ? "" : "/ops") + "/recurring/" + seriesId);
    }
}
