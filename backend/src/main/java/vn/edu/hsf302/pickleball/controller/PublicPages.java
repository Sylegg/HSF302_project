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
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;

@Controller
@HtmlPage
class PublicPages {
    private final VenueConfigurationService venues;

    PublicPages(VenueConfigurationService venues) {
        this.venues = venues;
    }

    @GetMapping("/")
    String home(Model m, @AuthenticationPrincipal AccountPrincipal p, @RequestParam(required=false) String branchId) {
        if (p != null && "coach".equals(p.actor().role())) return "redirect:/coach";
        var branches = venues.bookableBranches(visitor(p), page(0, 100)).items();
        m.addAttribute("branches", branches);
        if (!branches.isEmpty()) {
            var selected = branches.stream().filter(br -> br.branchId().equals(branchId))
                    .findFirst().orElse(branches.getFirst());
            m.addAttribute("branchId",selected.branchId());
            m.addAttribute("types",venues.courtTypes(id(selected.branchId()),page(0,100)).items());
        }
        return "home";
    }

    @GetMapping("/rules")
    String rules(Model m) {
        m.addAttribute("book", RulesController.RULES);
        return "rules";
    }
}
