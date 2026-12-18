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
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.*;

@Controller
@HtmlPage
class LoyaltyPages {
    private final LoyaltyService loyalty;

    LoyaltyPages(LoyaltyService loyalty) {
        this.loyalty = loyalty;
    }

    @GetMapping({"/loyalty","/admin/voucher-offers"})
    String list(@AuthenticationPrincipal AccountPrincipal p,Model m,@RequestParam(defaultValue="0") int page) {
        if ("admin".equals(p.actor().role())) m.addAttribute("rows",loyalty.listOffers(p.actor(),page(page,50)));
        else {
            m.addAttribute("wallet",loyalty.readLoyalty(p.actor()));
            m.addAttribute("rows",loyalty.listActiveOffers(p.actor(),page(page,50)));
        }
        return "order/loyalty";
    }

    @PostMapping("/admin/voucher-offers")
    Object save(@AuthenticationPrincipal AccountPrincipal p,@RequestParam(required=false) Long offerId,
                @ModelAttribute VoucherOfferRequest form) {
        loyalty.saveOffer(p.actor(),offerId,form);
        return go("/admin/voucher-offers");
    }

    @PostMapping("/loyalty")
    Object redeem(@AuthenticationPrincipal AccountPrincipal p,@ModelAttribute RedeemRequest form) {
        loyalty.redeem(p.actor(),form);
        return go("/loyalty");
    }
}
