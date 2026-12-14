package vn.edu.hsf302.pickleball.service.loyalty;

import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.LoyaltyView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.RedeemRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherView;

/** Loyalty use cases UC-029 (offers) and UC-030 (points and redemption). */
public interface LoyaltyService {
    LoyaltyView readLoyalty(Actor actor);

    PageView<VoucherOfferView> publicOffers(PageQuery page);

    PageView<VoucherOfferView> listActiveOffers(Actor actor, PageQuery page);

    PageView<VoucherOfferView> listOffers(Actor actor, PageQuery page);

    VoucherOfferView saveOffer(Actor actor, Long voucherOfferId, VoucherOfferRequest request);

    Redemption redeem(Actor actor, RedeemRequest request);

    /** created is false when the same request was already redeemed and the stored voucher is returned. */
    record Redemption(VoucherView voucher, boolean created) {}
}
