package vn.edu.hsf302.pickleball.service;

import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

@Service
class VenueSummaryServiceImpl implements VenueSummary {
    private final BranchRepository branches;

    VenueSummaryServiceImpl(BranchRepository branches) {
        this.branches = branches;
    }

    @Override
    public long countBranches() {
        return branches.count();
    }
}
