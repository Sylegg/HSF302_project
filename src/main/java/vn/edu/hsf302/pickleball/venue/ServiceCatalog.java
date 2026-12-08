package vn.edu.hsf302.pickleball.venue;

import java.math.BigDecimal;
import java.util.Optional;
import vn.edu.hsf302.pickleball.shared.contract.PageQuery;
import vn.edu.hsf302.pickleball.shared.contract.PageView;

/** TV1 supplies the branch scope validated from its Order, then takes its own price snapshot. */
public interface ServiceCatalog {
    PageView<Offering> availableOfferings(long branchId, PageQuery page);
    Optional<Offering> findAvailableOffering(long branchId, long offeringId);

    record Offering(long offeringId, long serviceId, String name, String kind, String unitLabel, BigDecimal unitPrice) {}
}
