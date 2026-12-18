package vn.edu.hsf302.pickleball.controller.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import java.time.Instant;
import java.util.Map;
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
import vn.edu.hsf302.pickleball.controller.booking.BookingSelections.Selection;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.VenueOperationsService;
import vn.edu.hsf302.pickleball.service.booking.BookingRetry;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.support.BookingValidation;

/** Customer booking endpoints (UC-009, UC-011..UC-013). Ownership is enforced in BookingService. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/bookings")
class BookingController {
    private final BookingService bookings;
    private final BookingRetry retry;
    private final VenueOperationsService venues;
    private final BookingSelections selections;

    BookingController(BookingService bookings, BookingRetry retry, VenueOperationsService venues,
                      BookingSelections selections) {
        this.bookings = bookings;
        this.retry = retry;
        this.venues = venues;
        this.selections = selections;
    }

    @PostMapping("/selections")
    Map<String, String> select(@AuthenticationPrincipal AccountPrincipal principal, @RequestBody Selection selection) {
        Actor actor = principal == null ? new Actor(0L, "customer", null) : principal.actor();
        if (!"customer".equals(actor.role())) throw ContractException.forbidden("Chỉ dành cho khách đặt sân.");
        var slot = BookingValidation.playSlot(selection.date(), selection.startTime(), selection.endTime());
        var result = venues.availability(actor, id(selection.branchId()), id(selection.courtTypeId()), slot,
                BookingValidation.courtCount(selection.courtCount()), null, null, null);
        if (!result.available() || result.quote() == null) throw ContractException.scheduleConflict();
        return Map.of("selectionId", selections.remember(selection, actor, Instant.now()));
    }

    @GetMapping("/selections/{selectionId}")
    Selection selection(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                        @PathVariable String selectionId) {
        return selections.require(selectionId, principal.actor(), Instant.now());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    BookingView create(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @RequestBody BookingRequest request) {
        var actor = principal.actor();
        selections.verify(request, actor, Instant.now());
        return retry.run(() -> bookings.create(actor, request));
    }

    @GetMapping
    PageView<BookingView> mine(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                               @RequestParam(required = false) String status,
                               @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return bookings.mine(principal.actor(), status, page(page, size));
    }

    @GetMapping("/{bookingId}")
    BookingView get(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                    @PathVariable String bookingId) {
        return bookings.get(principal.actor(), id(bookingId));
    }

    @PostMapping("/{bookingId}/cancel")
    BookingView cancel(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @PathVariable String bookingId, @RequestBody(required = false) CancelRequest request) {
        long id = id(bookingId);
        return retry.run(() -> bookings.cancel(principal.actor(), id, request));
    }

    @PostMapping("/{bookingId}/reschedule")
    BookingView reschedule(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                           @PathVariable String bookingId, @RequestBody RescheduleRequest request) {
        long id = id(bookingId);
        return retry.run(() -> bookings.reschedule(principal.actor(), id, request));
    }

    /** Simulated online payment of a held Booking. Active only when booking.simulated-payment.enabled=true. */
    @PostMapping("/{bookingId}/pay")
    BookingView pay(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                    @PathVariable String bookingId) {
        long id = id(bookingId);
        return retry.run(() -> bookings.pay(principal.actor(), id));
    }

}
