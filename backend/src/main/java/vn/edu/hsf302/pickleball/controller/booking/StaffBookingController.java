package vn.edu.hsf302.pickleball.controller.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import java.time.LocalDate;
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
import vn.edu.hsf302.pickleball.service.booking.RecurringBookingService;

/**
 * Front-desk endpoints (UC-010, UC-014..UC-016). The security filter already limits
 * /api/v1/ops/branches/{branchId}/** to admins and the staff of that branch; services check again.
 */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/ops/branches/{branchId}")
class StaffBookingController {
    private final BookingService bookings;
    private final RecurringBookingService series;
    private final BookingRetry retry;

    StaffBookingController(BookingService bookings, RecurringBookingService series, BookingRetry retry) {
        this.bookings = bookings;
        this.series = series;
        this.retry = retry;
    }

    @GetMapping("/bookings")
    PageView<BookingView> day(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                              @RequestParam LocalDate date, @RequestParam(defaultValue = "0") int page,
                              @RequestParam(defaultValue = "100") int size) {
        return bookings.branchDay(principal.actor(), id(branchId), date, page(page, size));
    }

    @PostMapping("/walk-ins")
    @ResponseStatus(HttpStatus.CREATED)
    BookingView walkIn(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                       @RequestBody WalkInRequest request) {
        long branch = id(branchId);
        return retry.run(() -> bookings.createWalkIn(principal.actor(), branch, request));
    }

    @PostMapping("/bookings/{bookingId}/collect")
    BookingView collect(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                        @PathVariable String bookingId, @RequestBody(required = false) CollectionRequest request) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.collect(principal.actor(), branch, booking, request));
    }

    @PostMapping("/bookings/{bookingId}/check-in")
    BookingView checkIn(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                        @PathVariable String bookingId) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.checkIn(principal.actor(), branch, booking));
    }

    @PostMapping("/bookings/{bookingId}/coaches/{reservationId}/end")
    BookingView endCoach(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                         @PathVariable String bookingId, @PathVariable String reservationId) {
        return retry.run(() -> bookings.endCoach(principal.actor(), id(branchId), id(bookingId), id(reservationId)));
    }

    @PostMapping("/bookings/{bookingId}/check-out")
    BookingView checkOut(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                         @PathVariable String bookingId) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.checkOut(principal.actor(), branch, booking));
    }

    @PostMapping("/bookings/{bookingId}/start-use")
    BookingView startCourtUse(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                              @PathVariable String bookingId) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.startCourtUse(principal.actor(), branch, booking));
    }

    @PostMapping("/bookings/{bookingId}/no-show")
    BookingView noShow(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                       @PathVariable String bookingId) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.markNoShow(principal.actor(), branch, booking));
    }

    @PostMapping("/bookings/{bookingId}/replace-court")
    BookingView replaceCourt(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                             @PathVariable String bookingId, @RequestBody ReplaceCourtRequest request) {
        long branch = id(branchId);
        long booking = id(bookingId);
        return retry.run(() -> bookings.replaceCourt(principal.actor(), branch, booking, request));
    }

    @GetMapping("/recurring-series")
    PageView<SeriesView> recurring(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                   @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return series.branch(principal.actor(), id(branchId), page(page, size));
    }
}
