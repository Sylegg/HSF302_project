package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;
import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import static vn.edu.hsf302.pickleball.support.VenueValidation.scope;
import static vn.edu.hsf302.pickleball.support.VenueValidation.slot;

import java.time.LocalDate;
import java.util.List;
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
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.service.VenueCatalogService;
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;
import vn.edu.hsf302.pickleball.service.VenueOperationsService;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
class VenueController {
    private static final String BRANCH = "/admin/branches/{branchId}";
    private static final String OPS = "/ops/branches/{branchId}";

    private final VenueConfigurationService config;
    private final VenueOperationsService operations;
    private final VenueCatalogService catalog;

    VenueController(VenueConfigurationService config, VenueOperationsService operations, VenueCatalogService catalog) {
        this.config = config;
        this.operations = operations;
        this.catalog = catalog;
    }

    @GetMapping("/admin/branches")
    PageView<BranchView> branches(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return config.branches(page(page, size));
    }

    @PostMapping("/admin/branches")
    @ResponseStatus(HttpStatus.CREATED)
    BranchView createBranch(@RequestBody BranchRequest request) {
        return config.saveBranch(null, request);
    }

    @PutMapping(BRANCH)
    BranchView updateBranch(@PathVariable String branchId, @RequestBody BranchRequest request) {
        return config.saveBranch(id(branchId), request);
    }

    @PutMapping(BRANCH + "/hours")
    BranchView updateHours(@PathVariable String branchId, @RequestBody HoursRequest request) {
        return config.saveHours(id(branchId), request);
    }

    @GetMapping("/admin/court-types")
    PageView<CourtTypeView> courtTypes(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return config.courtTypes(null, page(page, size));
    }

    @PostMapping("/admin/court-types")
    @ResponseStatus(HttpStatus.CREATED)
    CourtTypeView createType(@RequestBody CourtTypeRequest request) {
        return config.saveCourtType(null, request);
    }

    @PutMapping("/admin/court-types/{typeId}")
    CourtTypeView updateType(@PathVariable String typeId, @RequestBody CourtTypeRequest request) {
        return config.saveCourtType(id(typeId), request);
    }

    @GetMapping(BRANCH + "/courts")
    PageView<CourtView> courts(@PathVariable String branchId,
                              @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return config.courts(id(branchId), page(page, size));
    }

    @PostMapping(BRANCH + "/courts")
    @ResponseStatus(HttpStatus.CREATED)
    CourtView createCourt(@PathVariable String branchId, @RequestBody CourtRequest request) {
        return config.saveCourt(id(branchId), null, request);
    }

    @PutMapping(BRANCH + "/courts/{courtId}")
    CourtView updateCourt(@PathVariable String branchId, @PathVariable String courtId, @RequestBody CourtRequest request) {
        return config.saveCourt(id(branchId), id(courtId), request);
    }

    @GetMapping(BRANCH + "/prices")
    PageView<PriceView> prices(@PathVariable String branchId,
                              @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return config.prices(id(branchId), page(page, size));
    }

    @PostMapping(BRANCH + "/prices")
    @ResponseStatus(HttpStatus.CREATED)
    PriceView createPrice(@PathVariable String branchId, @RequestBody PriceRequest request) {
        return config.savePrice(id(branchId), null, request);
    }

    @PostMapping(BRANCH + "/prices/weekly")
    @ResponseStatus(HttpStatus.CREATED)
    List<PriceView> createWeeklyPrices(@PathVariable String branchId, @RequestBody WeeklyPriceRequest request) {
        return config.saveWeeklyPrices(id(branchId), request);
    }

    @GetMapping(BRANCH + "/pricing-readiness")
    PricingReadinessView pricingReadiness(@PathVariable String branchId) {
        return config.pricingReadiness(id(branchId));
    }

    @PutMapping(BRANCH + "/prices/{priceId}")
    PriceView updatePrice(@PathVariable String branchId, @PathVariable String priceId, @RequestBody PriceRequest request) {
        return config.savePrice(id(branchId), id(priceId), request);
    }

    private static Actor guestOrActor(AccountPrincipal principal) {
        return principal != null ? principal.actor() : new Actor(0L, "customer", null);
    }

    @GetMapping("/branches")
    PageView<BranchOption> bookableBranches(@AuthenticationPrincipal AccountPrincipal principal,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size) {
        return config.bookableBranches(guestOrActor(principal), page(page, size));
    }

    @GetMapping("/branches/{branchId}/court-types")
    PageView<CourtTypeView> bookableTypes(@AuthenticationPrincipal AccountPrincipal principal,
                                         @PathVariable String branchId, @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        long branch = id(branchId);
        scope(guestOrActor(principal), branch);
        return config.courtTypes(branch, page(page, size));
    }

    @GetMapping(value = "/branches/{branchId}/availability", params = "view!=day")
    AvailabilityView availability(@AuthenticationPrincipal AccountPrincipal principal,
                                  @PathVariable String branchId, @RequestParam String courtTypeId,
                                  @RequestParam LocalDate date, @RequestParam String startTime,
                                  @RequestParam String endTime, @RequestParam int courtCount,
                                  @RequestParam(required = false) String coachId,
                                  @RequestParam(required = false) String coachStartTime,
                                  @RequestParam(required = false) String coachEndTime,
                                  @RequestParam(defaultValue = "false") boolean capacityOnly) {
        var actor = guestOrActor(principal);
        var branch = id(branchId);
        var type = id(courtTypeId);
        var requestedSlot = slot(date, startTime, endTime);
        if (capacityOnly) return operations.courtCapacity(actor, branch, type, requestedSlot, courtCount);
        return operations.availability(actor, branch, type, requestedSlot,
                courtCount, coachId, coachStartTime, coachEndTime);
    }

    @GetMapping(value = "/branches/{branchId}/availability", params = "view=day")
    DayAvailability dayAvailability(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                    @RequestParam String courtTypeId, @RequestParam LocalDate date,
                                    @RequestParam int durationMinutes) {
        return operations.dayAvailability(guestOrActor(principal), id(branchId), id(courtTypeId), date, durationMinutes);
    }

    @GetMapping(OPS + "/maintenance")
    PageView<MaintenanceView> maintenance(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        return operations.maintenance(principal.actor(), id(branchId), page(page, size));
    }

    @GetMapping(OPS + "/courts")
    PageView<CourtView> opsCourts(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                 @RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "20") int size) {
        long branch = id(branchId);
        requireOperator(principal.actor(), branch);
        return config.courts(branch, page(page, size));
    }

    @GetMapping(OPS + "/court-schedule")
    CourtScheduleView courtSchedule(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                    @RequestParam LocalDate date) {
        return operations.courtSchedule(principal.actor(), id(branchId), date);
    }

    @PostMapping(OPS + "/maintenance")
    @ResponseStatus(HttpStatus.CREATED)
    MaintenanceView scheduleMaintenance(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                       @RequestBody MaintenanceRequest request) {
        return operations.scheduleMaintenance(principal.actor(), id(branchId), request);
    }

    @GetMapping("/admin/services")
    PageView<ServiceView> services(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return catalog.services(page(page, size));
    }

    @PostMapping("/admin/services")
    @ResponseStatus(HttpStatus.CREATED)
    ServiceView createService(@RequestBody ServiceRequest request) {
        return catalog.saveService(null, request);
    }

    @PutMapping("/admin/services/{serviceId}")
    ServiceView updateService(@PathVariable String serviceId, @RequestBody ServiceRequest request) {
        return catalog.saveService(id(serviceId), request);
    }

    @GetMapping(BRANCH + "/service-offerings")
    PageView<OfferingView> adminOfferings(@PathVariable String branchId,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "20") int size) {
        return catalog.offerings(id(branchId), page(page, size));
    }

    @PostMapping(BRANCH + "/service-offerings")
    OfferingView saveOffering(@PathVariable String branchId, @RequestBody OfferingRequest request) {
        return catalog.saveOffering(id(branchId), request);
    }

    @GetMapping(OPS + "/service-offerings")
    PageView<OfferingView> opsOfferings(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        long branch = id(branchId);
        requireOperator(principal.actor(), branch);
        return catalog.offerings(branch, page(page, size));
    }

    @GetMapping(OPS + "/operating-service-offerings")
    PageView<OfferingView> operatingOfferings(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable String branchId,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        long branch = id(branchId);
        requireOperator(principal.actor(), branch);
        return catalog.operatingOfferings(branch, page(page, size));
    }
}
