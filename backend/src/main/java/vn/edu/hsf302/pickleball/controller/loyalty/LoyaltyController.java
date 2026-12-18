package vn.edu.hsf302.pickleball.controller.loyalty;

import static vn.edu.hsf302.pickleball.support.VenueValidation.page;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.LoyaltyView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.RedeemRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherView;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService;

/** Customer loyalty endpoints (UC-030). Ownership comes from the session, never from the payload. */
@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class LoyaltyController {
    private final LoyaltyService loyalty;

    LoyaltyController(LoyaltyService loyalty) {
        this.loyalty = loyalty;
    }

    @GetMapping("/booking-offers")
    PageView<VoucherOfferView> publicOffers(@RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        return loyalty.publicOffers(page(page, size));
    }

    @GetMapping("/loyalty")
    LoyaltyView read(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal) {
        return loyalty.readLoyalty(principal.actor());
    }

    @GetMapping("/loyalty/voucher-offers")
    PageView<VoucherOfferView> offers(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return loyalty.listActiveOffers(principal.actor(), page(page, size));
    }

    /** 201 when a voucher is issued, 200 when the same redemptionRequestId is retried. */
    @PostMapping("/loyalty/redemptions")
    ResponseEntity<VoucherView> redeem(@AuthenticationPrincipal(errorOnInvalidType = true) AccountPrincipal principal,
                                       @RequestBody RedeemRequest request) {
        var result = loyalty.redeem(principal.actor(), request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.voucher());
    }
}
