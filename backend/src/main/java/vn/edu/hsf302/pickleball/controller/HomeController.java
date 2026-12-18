package vn.edu.hsf302.pickleball.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.service.VenueSummary;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
class HomeController {
    private final VenueSummary branches;

    HomeController(VenueSummary branches) {
        this.branches = branches;
    }

    @GetMapping("/api/v1/foundation/summary")
    FoundationSummary summary() {
        return new FoundationSummary(branches.countBranches());
    }

    record FoundationSummary(long branchCount) {}
}
