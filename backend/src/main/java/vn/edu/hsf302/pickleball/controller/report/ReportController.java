package vn.edu.hsf302.pickleball.controller.report;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.service.report.Reports;
import vn.edu.hsf302.pickleball.service.report.Reports.DashboardView;
import vn.edu.hsf302.pickleball.service.report.Reports.ReportView;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
class ReportController {
    private static final String BRANCH = "/api/v1/ops/branches/{branchId}";
    private final Reports reports;

    /** Khởi tạo controller báo cáo. */
    ReportController(Reports reports) {
        this.reports = reports;
    }

    /** Trả dashboard của chi nhánh trong ngày hiện tại. */
    @GetMapping(BRANCH + "/dashboard")
    DashboardView dashboard(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable long branchId) {
        return reports.readDashboard(principal.actor(), branchId);
    }

    /** Trả báo cáo cho chi nhánh trên đường dẫn vận hành. */
    @GetMapping(BRANCH + "/reports")
    ReportView branchReport(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable long branchId,
                            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
                            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
                            @RequestParam(defaultValue = "day") String granularity,
                            @RequestParam(required = false) String bookingStatus) {
        return reports.readReport(principal.actor(), branchId, fromDate, toDate, granularity, bookingStatus);
    }

    /** Trả báo cáo toàn hệ thống hoặc theo chi nhánh được Admin chọn. */
    @GetMapping("/api/v1/admin/reports")
    ReportView adminReport(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                           @RequestParam(required = false) Long branchId,
                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
                           @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
                           @RequestParam(defaultValue = "day") String granularity,
                           @RequestParam(required = false) String bookingStatus) {
        return reports.readReport(principal.actor(), branchId, fromDate, toDate, granularity, bookingStatus);
    }
}
