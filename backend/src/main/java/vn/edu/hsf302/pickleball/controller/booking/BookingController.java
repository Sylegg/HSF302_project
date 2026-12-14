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
import vn.edu.hsf302.pickleball.service.booking.BookingService;

/** Customer booking endpoints (UC-009, UC-011..UC-013). Ownership is enforced in BookingService. */
@RestController
@RequestMapping("/api/v1/bookings")
class BookingController {
    private final BookingService bookings;
    private final BookingRetry retry;

    BookingController(BookingService bookings, BookingRetry retry) {
        this.bookings = bookings;
        this.retry = retry;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    BookingView create(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                       @RequestBody BookingRequest request) {
        return retry.run(() -> bookings.create(principal.actor(), request));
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
