package vn.edu.hsf302.pickleball.service;

import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.Actor;

public interface VenueCatalogService extends ServiceCatalog {
    PageView<ServiceView> services(PageQuery page);

    ServiceView saveService(Long serviceId, ServiceRequest request);

    PageView<OfferingView> offerings(long branchId, PageQuery page);

    PageView<OfferingView> operatingOfferings(long branchId, PageQuery page);

    OfferingView saveOffering(long branchId, OfferingRequest request);

    String updateOfferingImage(Actor actor, long branchId, long offeringId, String imageUrl);
}
