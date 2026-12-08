package vn.edu.hsf302.pickleball.venue;

import org.springframework.stereotype.Service;

@Service
class VenueSummaryService implements VenueSummary {
    private final BranchRepository branches;

    VenueSummaryService(BranchRepository branches) {
        this.branches = branches;
    }

    @Override
    public long countBranches() {
        return branches.count();
    }
}
