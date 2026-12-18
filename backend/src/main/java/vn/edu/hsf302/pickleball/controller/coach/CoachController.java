package vn.edu.hsf302.pickleball.controller.coach;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.BookingView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CoachSlotRequest;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.service.coach.Coaches;
import vn.edu.hsf302.pickleball.service.coach.Coaches.*;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class CoachController {
    private static final String ADMIN = "/admin/branches/{branchId}/coaches";
    private static final String OPS = "/ops/branches/{branchId}/coaches";
    private final Coaches coaches;
    private final CoachSchedule schedule;
    private final BookingService bookings;

    /** Khởi tạo controller quản lý HLV. */
    CoachController(Coaches coaches, CoachSchedule schedule, BookingService bookings) {
        this.coaches = coaches;
        this.schedule = schedule;
        this.bookings = bookings;
    }

    /** Liệt kê hồ sơ HLV của chi nhánh. */
    @GetMapping({ADMIN, OPS})
    PageView<CoachView> list(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return coaches.list(principal.actor(), id(branchId), page(page, size));
    }

    /** Tạo hồ sơ HLV mới. */
    @PostMapping(ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    CoachView create(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                     @jakarta.validation.Valid @RequestBody Profile request) {
        return coaches.save(principal.actor(), id(branchId), null, request);
    }

    /** Cập nhật hồ sơ HLV hiện có. */
    @PutMapping(ADMIN + "/{coachId}")
    CoachView update(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                     @PathVariable String coachId, @jakarta.validation.Valid @RequestBody Profile request) {
        return coaches.save(principal.actor(), id(branchId), id(coachId), request);
    }

    record Transfer(@jakarta.validation.constraints.NotBlank String destinationId) {}

    @PostMapping(ADMIN + "/{coachId}/transfer")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void transfer(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                  @PathVariable String coachId, @jakarta.validation.Valid @RequestBody Transfer request) {
        coaches.transfer(principal.actor(), id(branchId), id(coachId), id(request.destinationId()));
    }

    /** Lưu các khung giờ khả dụng của HLV theo tuần. */
    @PutMapping(OPS + "/{coachId}/availability")
    CoachView availability(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                           @PathVariable String coachId, @RequestBody Hours request) {
        return coaches.availability(principal.actor(), id(branchId), id(coachId), request.slots());
    }

    /** Trả các HLV để khách chọn trong luồng đặt sân. */
    @GetMapping("/branches/{branchId}/bookable-coaches")
    List<CoachOption> options(@PathVariable String branchId,
            @RequestParam(required = false) java.time.LocalDate date,
            @RequestParam(required = false) java.time.LocalTime startTime,
            @RequestParam(required = false) java.time.LocalTime endTime) {
        long branch = id(branchId);
        var options = coaches.options(branch);
        if (date == null && startTime == null && endTime == null) return options;
        if (date == null || startTime == null || endTime == null)
            throw vn.edu.hsf302.pickleball.exception.ContractException.validation("Thiếu ngày hoặc thời gian thuê.");
        var slot = schedule.slot(date.atStartOfDay(vn.edu.hsf302.pickleball.dto.VenueSlot.ZONE)
                .withZoneSameInstant(java.time.ZoneOffset.UTC).toLocalDateTime(),
                new CoachSlotRequest(null, startTime, endTime));
        return options.stream().filter(option -> schedule.quote(branch, id(option.coachId()), slot).available()).toList();
    }

    record Hours(List<Hour> slots) {}
    record SwapRequest(String previousCoachId, String coachId, java.math.BigDecimal hourlyPrice) {}

    @PutMapping({"/bookings/{bookingId}/coach/{reservationId}",
                 "/ops/branches/{branchId}/bookings/{bookingId}/coach/{reservationId}"})
    BookingView swap(@AuthenticationPrincipal AccountPrincipal principal,
                     @PathVariable(required=false) String branchId, @PathVariable String bookingId,
                     @PathVariable String reservationId, @RequestBody SwapRequest request) {
        schedule.swap(principal.actor(), branchId == null ? null : id(branchId), id(bookingId),
                id(reservationId), id(request.previousCoachId()), id(request.coachId()), request.hourlyPrice());
        return bookings.get(principal.actor(), id(bookingId));
    }

    /** Thêm HLV vào Booking do khách sở hữu. */
    @PostMapping("/bookings/{bookingId}/coach")
    BookingView attachCustomer(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String bookingId,
                               @RequestBody CoachSlotRequest request) {
        schedule.attach(principal.actor(), null, id(bookingId), id(request.coachId()), request);
        return bookings.get(principal.actor(), id(bookingId));
    }

    /** Thêm HLV vào Booking trong chi nhánh vận hành. */
    @PostMapping("/ops/branches/{branchId}/bookings/{bookingId}/coach")
    BookingView attachOps(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                          @PathVariable String bookingId, @RequestBody CoachSlotRequest request) {
        schedule.attach(principal.actor(), id(branchId), id(bookingId), id(request.coachId()), request);
        return bookings.get(principal.actor(), id(bookingId));
    }
}
