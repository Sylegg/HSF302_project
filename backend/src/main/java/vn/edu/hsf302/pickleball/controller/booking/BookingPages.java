package vn.edu.hsf302.pickleball.controller.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import org.springframework.beans.factory.annotation.Value;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService;
import vn.edu.hsf302.pickleball.service.loyalty.VoucherApplicationService;
import vn.edu.hsf302.pickleball.dto.loyalty.VoucherApplicationApi.ApplyVoucherRequest;
import jakarta.servlet.http.HttpSession;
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
import vn.edu.hsf302.pickleball.controller.booking.BookingSelections.Selection;
import vn.edu.hsf302.pickleball.service.*;
import vn.edu.hsf302.pickleball.service.booking.*;
import vn.edu.hsf302.pickleball.service.coach.Coaches;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.support.BookingValidation;

@Controller
@HtmlPage
public class BookingPages {
    private final BranchPicker picker;
    private final VenueConfigurationService config;
    private final VenueOperationsService venues;
    private final BookingService bookings;
    private final RecurringBookingService series;
    private final BookingSelections selections;
    private final BookingRetry retry;
    private final Coaches coaches;
    private final CoachSchedule schedule;

    private final PaymentGateway gateway;
    private final ZaloPayGateway zaloPay;
    private final boolean simulated;
    private final LoyaltyService loyalty;
    private final VoucherApplicationService vouchers;

    private boolean onlineEnabled() { return simulated || gateway.enabled() || zaloPay.enabled(); }

    BookingPages(BranchPicker picker, VenueConfigurationService config, VenueOperationsService venues, BookingService bookings, RecurringBookingService series, BookingSelections selections, BookingRetry retry, Coaches coaches, CoachSchedule schedule,
                 PaymentGateway gateway, ZaloPayGateway zaloPay, LoyaltyService loyalty, VoucherApplicationService vouchers,
                 @Value("${booking.simulated-payment.enabled:false}") boolean simulated) {
        this.gateway = gateway;
        this.zaloPay = zaloPay;
        this.simulated = simulated;
        this.loyalty = loyalty;
        this.vouchers = vouchers;
        this.picker = picker;
        this.config = config;
        this.venues = venues;
        this.bookings = bookings;
        this.series = series;
        this.selections = selections;
        this.retry = retry;
        this.coaches = coaches;
        this.schedule = schedule;
    }

    @GetMapping("/availability")
    String find(@AuthenticationPrincipal AccountPrincipal p, Model m, @RequestParam(required=false) Long branchId,
                @RequestParam(required=false) String courtTypeId, @RequestParam(required=false) LocalDate date,
                @RequestParam(required=false) String startTime, @RequestParam(defaultValue="60") int durationMinutes, @RequestParam(defaultValue="1") int courtCount) {
        long branch = picker.choose(m,p,branchId);
        var types = config.courtTypes(branch,page(0,100)).items();
        var day = date == null ? today() : date;
        m.addAttribute("types",types);
        m.addAttribute("date",day);
        m.addAttribute("duration",durationMinutes);
        m.addAttribute("count",BookingValidation.courtCount(courtCount));
        if (!types.isEmpty()) {
            var type = types.stream().filter(t -> t.courtTypeId().equals(courtTypeId)).findFirst().orElse(types.getFirst());
            m.addAttribute("type", type);
            var available = venues.dayAvailability(visitor(p),branch,id(type.courtTypeId()),day,durationMinutes);
            m.addAttribute("day",available);
            var slots = available.starts().stream().filter(s -> !"past".equals(s.status()))
                    .sorted(Comparator.comparing(s -> !s.startTime().equals(startTime))).toList();
            m.addAttribute("slots",slots);
            m.addAttribute("chosen",startTime);
            m.addAttribute("missingTime",startTime != null && !startTime.isBlank()
                    && slots.stream().noneMatch(s -> s.startTime().equals(startTime)));
        }
        return "booking/search";
    }

    @PostMapping("/availability/select")
    Object select(@AuthenticationPrincipal AccountPrincipal p, @ModelAttribute Selection form,
                  @RequestParam(defaultValue="false") boolean recurring, HttpSession session) {
        var actor = visitor(p);
        if (!actor.role().equals("customer")) throw ContractException.forbidden("Chỉ dành cho khách đặt sân.");
        var result = venues.availability(actor,id(form.branchId()),id(form.courtTypeId()),
                BookingValidation.playSlot(form.date(), form.startTime(), form.endTime()),
                BookingValidation.courtCount(form.courtCount()), null, null, null);
        if (!result.available() || result.quote() == null) throw ContractException.scheduleConflict();
        String key = selections.remember(form, actor, Instant.now());
        String next = (recurring ? "/recurring/new" : "/bookings/new") + "?selectionId=" + key;
        if (p != null) return go(next);
        session.setAttribute("nextBooking", next);
        return go("/login");
    }

    @GetMapping("/bookings/new")
    String review(@AuthenticationPrincipal AccountPrincipal p, Model m, @RequestParam(required=false) String selectionId,
                  @RequestParam(required=false) String coachId, @RequestParam(required=false) String coachStart,
                  @RequestParam(required=false) String coachEnd) {
        if (selectionId == null) return "redirect:/availability";
        var s = selections.require(selectionId,p.actor(),Instant.now());
        if (coachId != null && coachId.isBlank()) coachId = null;
        String from = coachStart == null ? s.startTime() : coachStart;
        String to = coachEnd == null ? s.endTime() : coachEnd;
        var type = config.courtTypes(id(s.branchId()),page(0,100)).items().stream()
                .filter(t -> t.courtTypeId().equals(s.courtTypeId())).findFirst()
                .orElseThrow(() -> ContractException.stateConflict("Loại sân không còn khả dụng. Vui lòng tìm lại lịch."));
        m.addAttribute("type",type);
        m.addAttribute("online",onlineEnabled());
        if (onlineEnabled()) m.addAttribute("wallet",loyalty.readLoyalty(p.actor()));
        var availability = venues.availability(p.actor(),id(s.branchId()),id(s.courtTypeId()),
                BookingValidation.playSlot(s.date(),s.startTime(),s.endTime()),s.courtCount(),
                coachId,coachId == null ? null : from,coachId == null ? null : to);
        m.addAttribute("s",s);
        m.addAttribute("key",selectionId);
        m.addAttribute("options",coaches.options(id(s.branchId())));
        m.addAttribute("coachId",coachId);
        m.addAttribute("from",from);
        m.addAttribute("to",to);
        m.addAttribute("result",availability);
        return "booking/review";
    }

    @PostMapping("/bookings/new")
    Object create(@AuthenticationPrincipal AccountPrincipal p, @RequestParam String selectionId,
                  @RequestParam String collectionMode, @RequestParam(required=false) String coachId,
                  @RequestParam(required=false) LocalTime coachStart, @RequestParam(required=false) LocalTime coachEnd,
                  @RequestParam java.math.BigDecimal expectedTotal,@RequestParam(required=false) String voucherId,
                  org.springframework.web.servlet.mvc.support.RedirectAttributes flash) {
        if ("online".equals(collectionMode) && !onlineEnabled())
            throw ContractException.stateConflict("Thanh toán trực tuyến chưa khả dụng. Vui lòng chọn thanh toán tại sân.");
        boolean apply = voucherId != null && !voucherId.isBlank();
        if (apply && !"online".equals(collectionMode)) throw ContractException.validation("Voucher chỉ áp dụng cho đặt sân online.");
        var s = selections.require(selectionId,p.actor(),Instant.now());
        var coach = coachId == null || coachId.isBlank() ? null : new CoachSlotRequest(coachId,coachStart,coachEnd);
        var form = new BookingRequest(s.branchId(),s.courtTypeId(),s.date(),s.startTime(),s.endTime(),
                s.courtCount(),collectionMode,selectionId,coach,apply ? voucherId : null,expectedTotal);
        selections.verify(form,p.actor(),Instant.now());
        var booking = retry.run(() -> bookings.create(p.actor(),form));
        if (apply && booking.orderId() != null) {
            try {
                vouchers.apply(p.actor(),null,id(booking.orderId()),new ApplyVoucherRequest(voucherId));
            } catch (ContractException error) {
                flash.addFlashAttribute("notice","Đã tạo booking. Chưa áp dụng được voucher. " + error.getMessage());
            }
        }
        return go("/bookings/" + booking.bookingId());
    }

    @GetMapping("/bookings")
    String mine(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(defaultValue="0") int page) {
        m.addAttribute("rows", bookings.mine(p.actor(),null,page(page,50)));
        m.addAttribute("series", series.mine(p.actor(),page(page,50)));
        return "booking/list";
    }

    @GetMapping({"/bookings/{bookingId:[0-9]+}", "/ops/bookings/{bookingId:[0-9]+}"})
    String detail(Model m,@AuthenticationPrincipal AccountPrincipal p, @PathVariable long bookingId) {
        var b = bookings.get(p.actor(),bookingId);
        m.addAttribute("b",b);
        m.addAttribute("simulated",simulated);
        m.addAttribute("options", List.of("confirmed","checked_in").contains(b.status()) ? coaches.options(id(b.branchId())) : List.of());
        return "booking/detail";
    }

    @PostMapping({"/bookings/{bookingId}/coach","/ops/bookings/{bookingId}/coach"})
    Object coach(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long bookingId,
                 @ModelAttribute CoachSlotRequest form,@RequestParam(required=false) Long reservationId,
                 @RequestParam(required=false) Long previousCoachId,@RequestParam(required=false) java.math.BigDecimal hourlyPrice) {
        var b = bookings.get(p.actor(),bookingId);
        Long branch = "customer".equals(p.actor().role()) ? null : id(b.branchId());
        if (reservationId == null) schedule.attach(p.actor(),branch,bookingId,id(form.coachId()),form);
        else if (previousCoachId != null && hourlyPrice != null)
            schedule.swap(p.actor(),branch,bookingId,reservationId,previousCoachId,id(form.coachId()),hourlyPrice);
        else throw ContractException.validation("Thiếu thông tin đổi HLV.");
        return go((branch == null ? "" : "/ops") + "/bookings/" + bookingId);
    }

    @PostMapping("/bookings/{bookingId}/{action:reschedule|pay|cancel}")
    Object change(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long bookingId,@PathVariable String action,
                  @RequestParam(required=false) String reason,@ModelAttribute RescheduleRequest slot) {
        retry.run(() -> switch(action) {
            case "reschedule" -> bookings.reschedule(p.actor(),bookingId,slot);
            case "pay" -> bookings.pay(p.actor(),bookingId);
            default -> bookings.cancel(p.actor(),bookingId,new CancelRequest(reason));
        });
        return go("/bookings/" + bookingId);
    }
}
