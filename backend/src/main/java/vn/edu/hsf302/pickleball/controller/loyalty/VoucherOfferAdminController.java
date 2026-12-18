package vn.edu.hsf302.pickleball.controller.loyalty;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferView;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService;

/** Voucher offer management (UC-029, Admin). */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1/admin/voucher-offers")
class VoucherOfferAdminController {
    private final LoyaltyService loyalty;

    VoucherOfferAdminController(LoyaltyService loyalty) {
        this.loyalty = loyalty;
    }

    @GetMapping
    PageView<VoucherOfferView> list(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size) {
        return loyalty.listOffers(principal.actor(), page(page, size));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    VoucherOfferView create(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @RequestBody VoucherOfferRequest request) {
        return loyalty.saveOffer(principal.actor(), null, request);
    }

    @PutMapping("/{voucherOfferId}")
    VoucherOfferView update(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                            @PathVariable String voucherOfferId, @RequestBody VoucherOfferRequest request) {
        return loyalty.saveOffer(principal.actor(), id(voucherOfferId), request);
    }
}
