package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.service.report.Reports;
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;

@Controller
@HtmlPage
class ReportPages {
    private final BranchPicker picker;
    private final Reports reports;
    private final VenueConfigurationService config;

    ReportPages(BranchPicker picker, Reports reports, VenueConfigurationService config) {
        this.picker = picker;
        this.reports = reports;
        this.config = config;
    }

    @GetMapping("/ops/dashboard")
    String home(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId) {
        long br = picker.choose(m,p,branchId);
        var info = reports.readDashboard(p.actor(),br);
        m.addAttribute("summary",info);
        m.addAttribute("schedule",info.todaySchedule());
        return "ops/report";
    }

    @GetMapping({"/admin/reports","/ops/reports"})
    String report(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId,
                  @RequestParam(required=false) LocalDate fromDate,@RequestParam(required=false) LocalDate toDate,
                  @RequestParam(defaultValue="day") String granularity,@RequestParam(required=false) String bookingStatus,
                  jakarta.servlet.http.HttpServletRequest request) {
        boolean all = request.getRequestURI().endsWith("/admin/reports");
        boolean chainReport = all && "".equals(request.getParameter("branchId"));
        if (!chainReport) {
            branchId = picker.choose(m,p,branchId);
        } else {
            m.addAttribute("branches",config.branches(page(0,100)).items());
            m.addAttribute("branchId",branchId);
        }
        if (fromDate == null) fromDate = today().withDayOfMonth(1);
        if (toDate == null) toDate = today();
        var report = reports.readReport(p.actor(),branchId,fromDate,toDate,granularity,
                bookingStatus == null || bookingStatus.isBlank() ? null : bookingStatus);
        m.addAttribute("all",all);
        m.addAttribute("from",fromDate);
        m.addAttribute("to",toDate);
        m.addAttribute("unit",granularity);
        m.addAttribute("periods",report.periods());
        m.addAttribute("schedule",report.courtSchedule());
        return "ops/report";
    }
}
