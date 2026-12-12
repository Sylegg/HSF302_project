package vn.edu.hsf302.pickleball.service;

import java.util.List;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;

public interface VenueConfigurationService {
    PageView<BranchView> branches(PageQuery page);

    PageView<BranchOption> bookableBranches(Actor actor, PageQuery page);

    BranchView saveBranch(Long branchId, BranchRequest request);

    BranchView saveHours(long branchId, HoursRequest request);

    PageView<CourtTypeView> courtTypes(Long branchId, PageQuery page);

    CourtTypeView saveCourtType(Long typeId, CourtTypeRequest request);

    PageView<CourtView> courts(long branchId, PageQuery page);

    CourtView saveCourt(long branchId, Long courtId, CourtRequest request);

    PageView<PriceView> prices(long branchId, PageQuery page);

    PriceView savePrice(long branchId, Long priceId, PriceRequest request);

    List<PriceView> saveWeeklyPrices(long branchId, WeeklyPriceRequest request);

    PricingReadinessView pricingReadiness(long branchId);

    void requireType(long typeId);
}
