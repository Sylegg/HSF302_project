package vn.edu.hsf302.pickleball.controller.coach;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import vn.edu.hsf302.pickleball.service.coach.CoachPayroll.Adjustment;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.service.coach.CoachPayroll;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
public class CoachPayrollController {
    private final CoachPayroll payroll;
    public CoachPayrollController(CoachPayroll payroll) { this.payroll=payroll; }

    @GetMapping("/coach/me/income")
    Object own(@AuthenticationPrincipal AccountPrincipal user,@RequestParam LocalDate from,@RequestParam LocalDate to) {
        return payroll.statement(user.coachId(),from,to);
    }
    record Request(Long reservation,@Positive @Digits(integer=15,fraction=0) BigDecimal price,@NotBlank @Size(max=500) String reason) {}
    @PostMapping("/coach/me/requests")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void request(@AuthenticationPrincipal AccountPrincipal user,@Valid @RequestBody Request data) {
        payroll.request(user.coachId(),data.reservation(),data.price(),data.reason());
    }

    @GetMapping("/admin/coach-payroll")
    Object roster(@RequestParam YearMonth month) { return payroll.roster(month); }
    @GetMapping("/admin/coach-payroll/{coach}")
    Object detail(@PathVariable long coach,@RequestParam LocalDate from,@RequestParam LocalDate to) {
        return payroll.statement(coach,from,to);
    }
    record Decision(@NotBlank @Pattern(regexp="approved|rejected|resolved") String decision,@NotBlank @Size(max=500) String reply) {}
    @PostMapping("/admin/coach-payroll/{coach}/requests/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void decide(@PathVariable long coach,@PathVariable long id,@AuthenticationPrincipal AccountPrincipal user,
                @Valid @RequestBody Decision data) {
        payroll.decide(coach,user.accountId(),id,data.decision(),data.reply());
    }
    record Review(@NotNull @PositiveOrZero @Digits(integer=16,fraction=0) BigDecimal amount,@NotBlank @Size(max=500) String reason) {}
    @PostMapping("/admin/coach-payroll/{coach}/sessions/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void review(@PathVariable long coach,@PathVariable long id,@AuthenticationPrincipal AccountPrincipal user,
                @Valid @RequestBody Review data) {
        payroll.review(coach,user.accountId(),id,data.amount(),data.reason());
    }
    record DailyReviews(@NotNull LocalDate day, @NotEmpty java.util.List<@Valid @NotNull Adjustment> reviews) {}
    @PostMapping("/admin/coach-payroll/{coach}/reviews")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void reviewDay(@PathVariable long coach,@AuthenticationPrincipal AccountPrincipal user,@Valid @RequestBody DailyReviews data) {
        payroll.reviewDay(coach,user.accountId(),data.day(),data.reviews());
    }

    record Close(@NotNull LocalDate day, @NotNull @PositiveOrZero @Digits(integer=23,fraction=0) BigDecimal expected,
                 @NotEmpty java.util.Map<@Positive Long,@NotNull @Digits(integer=19,fraction=0) BigDecimal> lines,
                 @NotNull java.util.List<@Valid @NotNull Adjustment> reviews) {}
    @PostMapping("/admin/coach-payroll/{coach}/close")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void close(@PathVariable long coach,@AuthenticationPrincipal AccountPrincipal user,@Valid @RequestBody Close data) {
        payroll.close(coach,user.accountId(),data.day(),data.expected(),data.lines(),data.reviews());
    }
    record Payment(@NotBlank @Pattern(regexp="cash|transfer|void") String method,@Size(max=100) String reference,@Size(max=500) String note) {}
    @PostMapping("/admin/coach-payroll/{coach}/batches/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void settle(@PathVariable long coach,@PathVariable long id,@AuthenticationPrincipal AccountPrincipal user,
                @Valid @RequestBody Payment data) {
        payroll.settle(coach,user.accountId(),id,data.method(),data.reference(),data.note());
    }
}
