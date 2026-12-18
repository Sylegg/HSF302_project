package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.page;
import org.springframework.stereotype.Component;
import org.springframework.ui.Model;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.VenueApi.BranchOption;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;

@Component
public class BranchPicker {
    private final VenueConfigurationService config;
    private final jakarta.servlet.http.HttpServletRequest request;

    public BranchPicker(VenueConfigurationService config, jakarta.servlet.http.HttpServletRequest request) {
        this.config = config;
        this.request = request;
    }

    public long choose(Model m, AccountPrincipal p, Long requested) {
        if (p != null && p.actor().role().equals("staff")) requested = Pages.branch(p, requested);
        boolean admin = p != null && p.actor().role().equals("admin");
        var branches = admin
                ? config.branches(page(0,100)).items().stream().map(b -> new BranchOption(b.branchId(), b.name())).toList()
                : config.bookableBranches(Pages.visitor(p),page(0,100)).items();
        if (branches.isEmpty()) throw ContractException.validation("Chưa có chi nhánh khả dụng.");
        if (admin && requested == null && request.getSession().getAttribute("adminBranch") instanceof Long previous
                && branches.stream().anyMatch(b -> previous.toString().equals(b.branchId()))) requested = previous;
        long branch = requested == null ? Long.parseLong(branches.getFirst().branchId()) : requested;
        if (branches.stream().noneMatch(b -> Long.toString(branch).equals(b.branchId())))
            throw ContractException.validation("Chi nhánh không khả dụng.");
        if (admin) request.getSession().setAttribute("adminBranch",branch);
        m.addAttribute("branches", branches);
        m.addAttribute("branchId", branch);
        return branch;
    }
}
