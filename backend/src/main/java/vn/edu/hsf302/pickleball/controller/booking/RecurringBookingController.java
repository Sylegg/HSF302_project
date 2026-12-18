package vn.edu.hsf302.pickleball.controller.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.service.booking.BookingRetry;
import vn.edu.hsf302.pickleball.service.booking.RecurringBookingService;

/** Weekly recurring bookings (UC-017): preview, confirm, read, cancel one session or the whole series. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/recurring-series")
class RecurringBookingController {
    private final RecurringBookingService series;
    private final BookingRetry retry;

    RecurringBookingController(RecurringBookingService series, BookingRetry retry) {
        this.series = series;
        this.retry = retry;
    }

    @PostMapping("/preview")
    SeriesPreview preview(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                          @RequestBody RecurringRequest request) {
        return series.preview(principal.actor(), request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SeriesView confirm(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @RequestBody RecurringConfirmRequest request) {
        return retry.run(() -> series.confirm(principal.actor(), request));
    }

    @GetMapping
    PageView<SeriesView> mine(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                              @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return series.mine(principal.actor(), page(page, size));
    }

    @GetMapping("/{seriesId}")
    SeriesView get(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                   @PathVariable String seriesId) {
        return series.get(principal.actor(), id(seriesId));
    }

    @PostMapping("/{seriesId}/cancel")
    SeriesView cancel(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                      @PathVariable String seriesId, @RequestBody(required = false) CancelRequest request) {
        long id = id(seriesId);
        return retry.run(() -> series.cancelSeries(principal.actor(), id, request));
    }

    @PostMapping("/{seriesId}/occurrences/{occurrenceId}/cancel")
    SeriesView cancelOccurrence(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                @PathVariable String seriesId, @PathVariable String occurrenceId,
                                @RequestBody(required = false) CancelRequest request) {
        long series = id(seriesId);
        long occurrence = id(occurrenceId);
        return retry.run(() -> this.series.cancelOccurrence(principal.actor(), series, occurrence, request));
    }
}
