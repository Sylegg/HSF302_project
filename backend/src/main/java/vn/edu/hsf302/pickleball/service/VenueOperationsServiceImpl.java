package vn.edu.hsf302.pickleball.service;

import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import static vn.edu.hsf302.pickleball.support.VenueValidation.scope;
import static vn.edu.hsf302.pickleball.support.VenueValidation.slot;
import static vn.edu.hsf302.pickleball.support.VenueValidation.text;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import vn.edu.hsf302.pickleball.support.VenueValidation;

@Service
@Transactional
class VenueOperationsServiceImpl implements VenueOperationsService {
    private final VenueStore store;
    private final VenueConfigurationService configuration;
    private final CourtSchedule schedule;
    private final Pricing pricing;
    private final ObjectProvider<CoachQuoteReader> coaches;

    VenueOperationsServiceImpl(VenueStore store, VenueConfigurationService configuration, CourtSchedule schedule, Pricing pricing,
                    ObjectProvider<CoachQuoteReader> coaches) {
        this.store = store;
        this.configuration = configuration;
        this.schedule = schedule;
        this.pricing = pricing;
        this.coaches = coaches;
    }

    @Override
    public AvailabilityView availability(Actor actor, long branchId, long typeId, VenueSlot slot, int count, String coachId,
                                  String coachStart, String coachEnd) {
        scope(actor, branchId);
        configuration.requireType(typeId);
        if (count < 1 || Duration.between(slot.start(), slot.end()).toMinutes() < 60
                || !PricingServiceImpl.onBlock(slot.start().toLocalTime()) || !PricingServiceImpl.onBlock(slot.end().toLocalTime())) {
            throw ContractException.validation("Cần ít nhất một sân và ít nhất hai block 30 phút.");
        }
        if (store.branch(branchId, false).equals("active") && !VenueStore.covers(store.hours(branchId), slot)) {
            throw ContractException.validation("Khoảng yêu cầu nằm ngoài giờ hoạt động.");
        }
        boolean hasCoach = coachId != null || coachStart != null || coachEnd != null;
        VenueSlot coachSlot = null;
        CoachQuoteReader coachReader = null;
        long requestedCoach = 0;
        if (hasCoach) {
            requestedCoach = id(coachId);
            coachSlot = slot(slot.start().toLocalDate(), coachStart, coachEnd);
            if (coachSlot.start().isBefore(slot.start()) || coachSlot.end().isAfter(slot.end())
                    || Duration.between(coachSlot.start(), coachSlot.end()).toMinutes() < 60
                    || !PricingServiceImpl.onBlock(coachSlot.start().toLocalTime())
                    || !PricingServiceImpl.onBlock(coachSlot.end().toLocalTime())) {
                throw ContractException.validation("Khoảng HLV phải hợp lệ và nằm trong khoảng đặt sân.");
            }
            coachReader = coaches.getIfAvailable();
            if (coachReader == null) throw ContractException.temporarilyUnavailable();
        }
        var availability = schedule.availability(branchId, typeId, slot);
        boolean courtsAvailable = availability.count() >= count;
        QuoteView quote = null;
        Boolean coachAvailable = null;
        if (courtsAvailable) {
            var court = pricing.quote(branchId, typeId, slot, count);
            if (hasCoach) {
                var coach = coachReader.quote(branchId, requestedCoach, coachSlot);
                coachAvailable = coach.available();
                if (coach.available()) {
                    quote = new QuoteView(court.total().toPlainString(), coach.fee().toPlainString(),
                            court.total().add(coach.fee()).toPlainString(), court.currency());
                }
            } else {
                quote = new QuoteView(court.total().toPlainString(), null, court.total().toPlainString(), court.currency());
            }
        }
        return new AvailabilityView(Long.toString(branchId), Long.toString(typeId),
                courtsAvailable && !Boolean.FALSE.equals(coachAvailable), availability.count(), quote, coachAvailable,
                availability.checkedAtUtc().toInstant(ZoneOffset.UTC));
    }

    @Override
    public PageView<MaintenanceView> maintenance(Actor actor, long branchId, PageQuery page) {
        requireOperator(actor, branchId);
        store.branch(branchId, false);
        var entries = store.page(page, "m.maintenance_id, m.maintenance_status", """
                dbo.maintenance m WHERE EXISTS (
                    SELECT 1 FROM dbo.court_allocation a JOIN dbo.court c ON c.court_id=a.court_id
                    WHERE a.maintenance_id=m.maintenance_id AND c.branch_id=?)
                """, "m.maintenance_id", (r,i) -> new MaintenanceRow(r.getLong(1), r.getString(2)), branchId);
        var views = entries.items().stream().map(entry -> {
            var courts = store.sql().query("""
                    SELECT a.court_id,a.starts_at,a.ends_at FROM dbo.court_allocation a
                    JOIN dbo.court c ON c.court_id=a.court_id
                    WHERE a.maintenance_id=? AND c.branch_id=? ORDER BY a.court_id
                    """, VenueOperationsServiceImpl::allocation, entry.id(), branchId);
            var first = courts.getFirst();
            return new MaintenanceView(Long.toString(entry.id()), courts.stream().map(Interval::courtId).toList(),
                    first.start(), first.end(), entry.status());
        }).toList();
        return new PageView<>(views, entries.page(), entries.size(), entries.totalItems());
    }

    @Override
    public MaintenanceView scheduleMaintenance(Actor actor, long branchId, MaintenanceRequest request) {
        requireOperator(actor, branchId);
        if (request.courtIds() == null || request.courtIds().isEmpty()) {
            throw ContractException.validation("Cần chọn ít nhất một sân.");
        }
        var courts = request.courtIds().stream().map(VenueValidation::id).toList();
        if (new HashSet<>(courts).size() != courts.size()) {
            throw ContractException.validation("Danh sách sân không được lặp.");
        }
        var period = slot(request.date(), request.startTime(), request.endTime());
        var reason = text(request.reason(), 1000);
        var selection = new CourtSchedule.SpecificCourts(courts);
        var decision = schedule.lock(branchId, List.of(selection));
        long id = store.sql().queryForObject("""
                INSERT dbo.maintenance (reason,maintenance_status,created_by_account_id)
                OUTPUT INSERTED.maintenance_id VALUES (?,'scheduled',?)
                """, Long.class, reason, actor.accountId());
        schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(period,
                new CourtSchedule.Maintenance(id), selection)));
        return new MaintenanceView(Long.toString(id), courts.stream().sorted().map(String::valueOf).toList(),
                period.utcStart().toInstant(ZoneOffset.UTC), period.utcEnd().toInstant(ZoneOffset.UTC), "scheduled");
    }

    private static Interval allocation(ResultSet row, int index) throws SQLException {
        return new Interval(row.getString(1), VenueStore.dateTime(row, 2).toInstant(ZoneOffset.UTC),
                VenueStore.dateTime(row, 3).toInstant(ZoneOffset.UTC));
    }

    private record MaintenanceRow(long id, String status) {}
    private record Interval(String courtId, java.time.Instant start, java.time.Instant end) {}
}
