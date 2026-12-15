package vn.edu.hsf302.pickleball.service;

import static vn.edu.hsf302.pickleball.support.VenueValidation.choice;
import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.money;
import static vn.edu.hsf302.pickleball.support.VenueValidation.text;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@Service
@Transactional
class VenueCatalogServiceImpl implements VenueCatalogService {
    private static final String AVAILABLE = """
            dbo.branch_service_offering o JOIN dbo.service s ON s.service_id=o.service_id
            WHERE o.branch_id=? AND o.availability_status='available'
            """;
    private static final String OFFERING = "o.branch_service_offering_id,s.service_id,s.name,s.service_kind,s.unit_label,o.unit_price";
    private final VenueStore store;

    VenueCatalogServiceImpl(VenueStore store) { this.store = store; }

    @Override
    public PageView<Offering> availableOfferings(long branchId, PageQuery page) {
        store.branch(branchId, false);
        return store.page(page, OFFERING, AVAILABLE, "o.branch_service_offering_id",
                VenueCatalogServiceImpl::offering, branchId);
    }

    @Override
    public Optional<Offering> findAvailableOffering(long branchId, long offeringId) {
        if (!"active".equals(store.branch(branchId, false))) {
            return Optional.empty();
        }
        return store.sql().query("SELECT " + OFFERING + " FROM " + AVAILABLE + " AND o.branch_service_offering_id=?",
                VenueCatalogServiceImpl::offering, branchId, offeringId).stream().findFirst();
    }

    @Override
    public PageView<ServiceView> services(PageQuery page) {
        return store.page(page, "service_id,name,service_kind,unit_label", "dbo.service", "service_id",
                (r,i) -> new ServiceView(r.getString(1), r.getString(2), r.getString(3), r.getString(4)));
    }

    @Override
    public ServiceView saveService(Long serviceId, ServiceRequest request) {
        String name = text(request.name(), 160);
        String kind = choice(request.kind(), "rental", "sale");
        String unit = text(request.unitLabel(), 160);
        if (serviceId == null) {
            serviceId = store.sql().queryForObject("""
                    INSERT dbo.service (name,service_kind,unit_label) OUTPUT INSERTED.service_id VALUES (?,?,?)
                    """, Long.class, name, kind, unit);
        } else if (store.sql().update("UPDATE dbo.service SET name=?,service_kind=?,unit_label=? WHERE service_id=?",
                name, kind, unit, serviceId) == 0) {
            throw ContractException.notFound();
        }
        return new ServiceView(serviceId.toString(), name, kind, unit);
    }

    @Override
    public PageView<OfferingView> offerings(long branchId, PageQuery page) {
        store.branch(branchId, false);
        return readOfferings(branchId, page);
    }

    @Override
    public PageView<OfferingView> operatingOfferings(long branchId, PageQuery page) {
        if (!"active".equals(store.branch(branchId, false))) {
            throw ContractException.stateConflict("Chi nhánh được chọn hiện không hoạt động.");
        }
        return readOfferings(branchId, page);
    }

    private PageView<OfferingView> readOfferings(long branchId, PageQuery page) {
        return store.page(page, "o.branch_service_offering_id,o.branch_id,o.service_id,o.unit_price,"
                        + "o.availability_status,s.name,s.service_kind,s.unit_label",
                "dbo.branch_service_offering o JOIN dbo.service s ON s.service_id=o.service_id WHERE o.branch_id=?",
                "o.branch_service_offering_id",
                (r,i) -> new OfferingView(r.getString(1), r.getString(2), r.getString(3),
                        r.getBigDecimal(4).toPlainString(), r.getString(5), r.getString(6),
                        r.getString(7), r.getString(8)), branchId);
    }

    @Override
    public OfferingView saveOffering(long branchId, OfferingRequest request) {
        long serviceId = id(request.serviceId());
        var amount = money(request.unitPrice(), false);
        String status = choice(request.availabilityStatus(), "available", "unavailable");
        store.branch(branchId, true);
        VenueStore.required(store.sql().queryForList("SELECT service_id FROM dbo.service WHERE service_id=?",
                Long.class, serviceId));
        var ids = store.sql().queryForList("""
                UPDATE dbo.branch_service_offering SET unit_price=?,availability_status=?
                OUTPUT INSERTED.branch_service_offering_id WHERE branch_id=? AND service_id=?
                """, Long.class, amount, status, branchId, serviceId);
        long offeringId = ids.isEmpty() ? store.sql().queryForObject("""
                INSERT dbo.branch_service_offering (branch_id,service_id,unit_price,availability_status)
                OUTPUT INSERTED.branch_service_offering_id VALUES (?,?,?,?)
                """, Long.class, branchId, serviceId, amount, status) : ids.getFirst();
        var metadata = store.sql().queryForMap(
                "SELECT name,service_kind,unit_label FROM dbo.service WHERE service_id=?", serviceId);
        return new OfferingView(Long.toString(offeringId), Long.toString(branchId), Long.toString(serviceId),
                amount.toPlainString(), status, (String) metadata.get("name"),
                (String) metadata.get("service_kind"), (String) metadata.get("unit_label"));
    }

    private static Offering offering(ResultSet r, int i) throws SQLException {
        return new Offering(r.getLong(1), r.getLong(2), r.getString(3), r.getString(4), r.getString(5), r.getBigDecimal(6));
    }
}
