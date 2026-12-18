package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.*;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.*;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;

@Controller
@HtmlPage
class ManagementPages {
    private final VenueConfigurationService config;
    private final BranchPicker picker;
    private final VenueCatalogService catalog;
    private final ServiceImageService images;
    private final AccountService accounts;

    ManagementPages(VenueConfigurationService config, BranchPicker picker, VenueCatalogService catalog, ServiceImageService images, AccountService accounts) {
        this.config = config;
        this.picker = picker;
        this.catalog = catalog;
        this.images = images;
        this.accounts = accounts;
    }

    @GetMapping("/admin/accounts")
    String users(Model m) {
        m.addAttribute("users", accounts.listManagedAccounts());
        m.addAttribute("branches", config.branches(page(0,100)).items());
        return "admin/accounts";
    }

    @PostMapping("/admin/accounts")
    Object staff(@Valid @ModelAttribute CreateStaffRequest form) {
        accounts.createStaff(form);
        return go("/admin/accounts");
    }

    @PostMapping("/admin/accounts/{accountId}/{action}")
    Object manage(@PathVariable long accountId,@PathVariable String action,@RequestParam(required=false) Long branchId) {
        switch(action) {
            case "lock" -> accounts.lockAccount(accountId);
            case "unlock" -> accounts.unlockAccount(accountId);
            case "branch" -> {
                if (branchId == null || branchId < 1) throw ContractException.validation("Chọn chi nhánh.");
                accounts.assignStaffBranch(accountId,branchId);
            }
            default -> throw ContractException.notFound();
        }
        return go("/admin/accounts");
    }

    @GetMapping("/admin/branches")
    String branches(Model m,@RequestParam(defaultValue="0") int page) {
        m.addAttribute("rows",config.branches(page(page,50)));
        return "admin/branches";
    }

    @PostMapping("/admin/branches")
    Object save(@RequestParam(required=false) Long branchId,@ModelAttribute BranchRequest form) {
        config.saveBranch(branchId,form);
        return go("/admin/branches");
    }

    @PostMapping("/admin/branches/{branchId}/hours")
    Object hours(@PathVariable long branchId,@ModelAttribute HoursRequest form) {
        config.saveHours(branchId,form);
        return go("/admin/branches");
    }

    @GetMapping({"/admin/courts","/admin/court-types","/admin/prices"})
    String courts(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId,
                  @RequestParam(defaultValue="0") int page,jakarta.servlet.http.HttpServletRequest request) {
        long br = picker.choose(m,p,branchId);
        m.addAttribute("types",config.courtTypes(null,page(0,100)).items());
        if (request.getRequestURI().endsWith("/prices")) {
            m.addAttribute("rows",config.prices(br,page(page,50)));
            m.addAttribute("ready",config.pricingReadiness(br));
            return "admin/prices";
        }
        m.addAttribute("rows",config.courts(br,page(page,50)));
        return "admin/courts";
    }

    @PostMapping("/admin/courts")
    Object court(@RequestParam long branchId,@RequestParam(required=false) Long courtId,@ModelAttribute CourtRequest form) {
        config.saveCourt(branchId,courtId,form);
        return go("/admin/courts?branchId=" + branchId);
    }

    @PostMapping("/admin/court-types")
    Object type(@RequestParam long branchId,@RequestParam(required=false) Long typeId,@ModelAttribute CourtTypeRequest form) {
        config.saveCourtType(typeId,form);
        return go("/admin/courts?branchId=" + branchId);
    }

    @PostMapping("/admin/prices")
    Object price(@RequestParam long branchId,@RequestParam(required=false) Long priceId,@ModelAttribute PriceRequest form) {
        config.savePrice(branchId,priceId,form);
        return go("/admin/prices?branchId=" + branchId);
    }

    @PostMapping("/admin/prices/weekly")
    Object weekly(@RequestParam long branchId,@ModelAttribute WeeklyPriceRequest form) {
        config.saveWeeklyPrices(branchId,form);
        return go("/admin/prices?branchId=" + branchId);
    }

    @GetMapping({"/admin/services","/ops/service-offerings"})
    String services(Model m,@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long branchId) {
        long br = picker.choose(m,p,branchId);
        if ("admin".equals(p.actor().role())) m.addAttribute("services", catalog.services(page(0,100)).items());
        m.addAttribute("offers",catalog.operatingOfferings(br,page(0,100)).items());
        return "admin/services";
    }

    @PostMapping("/admin/services/save")
    Object service(@RequestParam long branchId,@RequestParam(required=false) Long serviceId,@ModelAttribute ServiceRequest form) {
        catalog.saveService(serviceId,form);
        return go("/admin/services?branchId=" + branchId);
    }

    @PostMapping("/admin/services/offer")
    Object offer(@RequestParam long branchId,@ModelAttribute OfferingRequest form) {
        catalog.saveOffering(branchId,form);
        return go("/admin/services?branchId=" + branchId);
    }

    @PostMapping("/ops/services/image")
    Object image(@AuthenticationPrincipal AccountPrincipal p,@RequestParam long branchId,@RequestParam long serviceId,
                 @RequestParam(required=false) org.springframework.web.multipart.MultipartFile file,
                 @RequestParam(defaultValue="false") boolean reset) {
        if (reset) images.reset(p.actor(),branch(p,branchId),serviceId);
        else images.upload(p.actor(),branch(p,branchId),serviceId,file);
        return go("/admin/services?branchId=" + branchId);
    }
}
