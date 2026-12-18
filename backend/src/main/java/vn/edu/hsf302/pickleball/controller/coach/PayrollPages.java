package vn.edu.hsf302.pickleball.controller.coach;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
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
import vn.edu.hsf302.pickleball.service.coach.CoachPayroll;
import java.math.BigDecimal;

@Controller
@HtmlPage
public class PayrollPages {
    // Form của trang lương huấn luyện viên (chuyển từ CoachPayrollController REST cũ).
    record Request(Long reservation,@Positive @Digits(integer=15,fraction=0) BigDecimal price,@NotBlank @Size(max=500) String reason) {}
    record Decision(@NotBlank @Pattern(regexp="approved|rejected|resolved") String decision,@NotBlank @Size(max=500) String reply) {}
    record Review(@NotNull @PositiveOrZero @Digits(integer=16,fraction=0) BigDecimal amount,@NotBlank @Size(max=500) String reason) {}
    record Payment(@NotBlank @Pattern(regexp="cash|transfer|void") String method,@Size(max=100) String reference,@Size(max=500) String note) {}

    private final CoachPayroll payroll;

    PayrollPages(CoachPayroll payroll) {
        this.payroll = payroll;
    }

    @GetMapping({"/coach/income","/admin/coach-payroll"})
    String income(@AuthenticationPrincipal AccountPrincipal p,Model m,@RequestParam(required=false) Long coach,
                  @RequestParam(required=false) LocalDate fromDate,@RequestParam(required=false) LocalDate toDate,
                  @RequestParam(required=false) YearMonth month) {
        if (month == null) month = YearMonth.from(today());
        m.addAttribute("month",month.toString());
        if ("coach".equals(p.actor().role())) coach = p.coachId();
        else m.addAttribute("roster",payroll.roster(month));
        if (coach != null) {
            LocalDate from = fromDate == null ? month.atDay(1) : fromDate;
            LocalDate to = toDate == null ? month.atEndOfMonth() : toDate;
            m.addAttribute("from",from);
            m.addAttribute("to",to);
            m.addAttribute("coach",coach);
            var statement = (Map<?,?>) payroll.statement(coach,from,to);
            m.addAttribute("statement",statement);
            if ("admin".equals(p.actor().role())) m.addAttribute("days",dailyBalances(statement));
        }
        return "coach/income";
    }

    public record Balance(LocalDate date,Map<Long,BigDecimal> lines,BigDecimal total) {}

    // Only show eligible sessions. The service rechecks the amounts and locks the day on submit.
    private List<Balance> dailyBalances(Map<?,?> statement) {
        Map<LocalDate,Map<Long,BigDecimal>> days = new TreeMap<>();
        for (Object item : (List<?>)statement.get("sessions")) {
            var s = (Map<?,?>) item;
            if (s.get("earned") == null || s.get("fee") == null || !zero(s.get("locked"))
                    || !zero(s.get("disputed")) || !zero(s.get("pending"))) continue;
            if (!"no_show".equals(s.get("sessionState")) && (zero(s.get("done")) || zero(s.get("collected")))) continue;
            var due = new BigDecimal(s.get("earned").toString()).subtract(new BigDecimal(s.get("paid").toString()));
            if (due.signum() == 0) continue;
            var date = LocalDate.parse(s.get("starts").toString().substring(0,10));
            days.computeIfAbsent(date,k -> new TreeMap<>()).put(Long.valueOf(s.get("id").toString()),due);
        }
        return days.entrySet().stream().map(e -> new Balance(e.getKey(),e.getValue(),
                e.getValue().values().stream().reduce(BigDecimal.ZERO,BigDecimal::add))).toList();
    }

    private boolean zero(Object v) {
        return v == null || Boolean.FALSE.equals(v) || v instanceof Number n && n.doubleValue() == 0;
    }

    @PostMapping("/coach/requests")
    Object request(@AuthenticationPrincipal AccountPrincipal p,@Valid @ModelAttribute Request form) {
        payroll.request(p.coachId(),form.reservation(),form.price(),form.reason());
        return go("/coach/income");
    }

    @PostMapping("/admin/coach-payroll/{coach}/requests/{id}")
    Object decide(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long coach,@PathVariable long id,
                  @Valid @ModelAttribute Decision form) {
        payroll.decide(coach,p.accountId(),id,form.decision(),form.reply());
        return go("/admin/coach-payroll?coach=" + coach);
    }

    @PostMapping("/admin/coach-payroll/{coach}/sessions/{id}")
    Object review(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long coach,@PathVariable long id,
                  @Valid @ModelAttribute Review form) {
        payroll.review(coach,p.accountId(),id,form.amount(),form.reason());
        return go("/admin/coach-payroll?coach=" + coach);
    }

    record CloseForm(@jakarta.validation.constraints.NotNull LocalDate day,
                     @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.PositiveOrZero BigDecimal expected,
                     @jakarta.validation.constraints.NotEmpty Map<Long,BigDecimal> lines) {}

    @PostMapping("/admin/coach-payroll/{coach}/close")
    Object close(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long coach,@Valid @ModelAttribute CloseForm form) {
        payroll.close(coach,p.accountId(),form.day(),form.expected(),form.lines(),List.of());
        return go("/admin/coach-payroll?coach=" + coach + "&month=" + YearMonth.from(form.day()));
    }

    @PostMapping("/admin/coach-payroll/{coach}/batches/{id}")
    Object settle(@AuthenticationPrincipal AccountPrincipal p,@PathVariable long coach,@PathVariable long id,
                  @Valid @ModelAttribute Payment form) {
        payroll.settle(coach,p.accountId(),id,form.method(),form.reference(),form.note());
        return go("/admin/coach-payroll?coach=" + coach);
    }
}
