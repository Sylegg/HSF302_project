package vn.edu.hsf302.pickleball.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@Service
class CourtScheduleServiceImpl implements CourtSchedule {
    private final VenueStore store;

    CourtScheduleServiceImpl(VenueStore store) { this.store = store; }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Decision lock(long branchId, List<Selection> selections) {
        String branchStatus = store.branch(branchId, false);
        var ids = new TreeSet<Long>();
        for (var selection : selections) {
            switch (selection) {
                case ByType type -> ids.addAll(store.courtIds(branchId, type.courtTypeId()));
                case SpecificCourts specific -> ids.addAll(specific.courtIds());
            }
        }
        var courts = new TreeMap<Long, VenueStore.CourtRow>();
        for (long id : ids) courts.put(id, store.lockCourt(id, branchId));
        return new Locked(branchId, branchStatus, courts, store.hours(branchId), store.now(), transaction());
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public List<Long> checkAndAllocate(Decision decision, List<CourtPlan> plans) {
        var locked = current(decision);
        var ids = new ArrayList<Long>();
        for (var plan : plans) {
            Long bookingType = verifyOwner(plan.owner(), locked.branchId());
            var selected = choose(locked, plan, bookingType);
            for (long courtId : selected) ids.add(insert(courtId, plan, locked));
        }
        return List.copyOf(ids);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void release(Decision decision, List<Long> allocationIds) {
        var locked = current(decision);
        for (long id : new TreeSet<>(allocationIds)) {
            long courtId = VenueStore.required(store.sql().queryForList(
                    "SELECT court_id FROM dbo.court_allocation WHERE allocation_id=?", Long.class, id));
            if (!locked.courts().containsKey(courtId)) throw ContractException.notFound();
            store.sql().update("""
                    UPDATE dbo.court_allocation SET allocation_status='released', released_at=?
                    WHERE allocation_id=? AND allocation_status IN ('held','allocated','in_use')
                    """, locked.nowUtc(), id);
        }
    }

    @Override
    @Transactional
    public Availability availability(long branchId, long typeId, VenueSlot slot) {
        String status = store.branch(branchId, false);
        var now = store.now();
        if (!"active".equals(status) || !VenueStore.covers(store.hours(branchId), slot)) {
            return new Availability(0, now);
        }
        int count = store.sql().queryForObject("""
                SELECT COUNT(*) FROM dbo.court c
                WHERE c.branch_id=? AND c.court_type_id=? AND c.court_status='active'
                AND NOT EXISTS (
                    SELECT 1 FROM dbo.court_allocation a WHERE a.court_id=c.court_id
                    AND a.starts_at<? AND a.ends_at>? AND
                """ + VenueStore.EFFECTIVE + ")", Integer.class, branchId, typeId, slot.utcEnd(), slot.utcStart(), now);
        return new Availability(count, now);
    }

    private List<Long> choose(Locked locked, CourtPlan plan, Long bookingType) {
        boolean maintenance = plan.owner() instanceof Maintenance;
        if (!maintenance && (!"active".equals(locked.branchStatus())
                || !VenueStore.covers(locked.hours(), plan.slot()))) {
            throw ContractException.scheduleConflict();
        }
        List<Long> selected;
        switch (plan.selection()) {
            case ByType type -> {
                if (bookingType == null || bookingType != type.courtTypeId() || type.count() < 1) {
                    throw ContractException.validation("Lựa chọn loại và số sân chỉ áp dụng cho Booking.");
                }
                selected = locked.courts().entrySet().stream()
                        .filter(entry -> entry.getValue().typeId() == type.courtTypeId()
                                && "active".equals(entry.getValue().status()))
                        .map(Map.Entry::getKey)
                        .filter(id -> store.free(id, plan.slot(), locked.nowUtc()))
                        .limit(type.count()).toList();
                if (selected.size() != type.count()) throw ContractException.scheduleConflict();
            }
            case SpecificCourts specific -> {
                selected = specific.courtIds();
                if (selected.isEmpty() || new HashSet<>(selected).size() != selected.size()) {
                    throw ContractException.validation("Danh sách sân phải có giá trị và không lặp.");
                }
                for (long id : selected) {
                    var court = locked.courts().get(id);
                    if (court == null) throw ContractException.notFound();
                    if (bookingType != null && bookingType != court.typeId()) {
                        throw ContractException.validation("Sân phải cùng loại với Booking.");
                    }
                    if ((!maintenance && !"active".equals(court.status()))
                            || !store.free(id, plan.slot(), locked.nowUtc())) throw ContractException.scheduleConflict();
                }
            }
        }
        return selected;
    }

    private Long verifyOwner(Owner owner, long branchId) {
        return switch (owner) {
            case Booking booking -> VenueStore.required(store.sql().queryForList(
                    "SELECT court_type_id FROM dbo.booking WHERE booking_id=? AND branch_id=?",
                    Long.class, booking.id(), branchId));
            case Match match -> {
                VenueStore.required(store.sql().queryForList("""
                    SELECT m.match_no FROM dbo.tournament_matches m
                    JOIN dbo.tournament t ON t.tournament_id=m.tournament_id
                    WHERE m.tournament_id=? AND m.match_no=? AND t.branch_id=?
                    """, Integer.class, match.tournamentId(), match.matchNo(), branchId));
                yield null;
            }
            case Maintenance maintenance -> {
                var assigned = store.sql().queryForList("""
                        SELECT DISTINCT c.branch_id FROM dbo.court_allocation a JOIN dbo.court c ON c.court_id=a.court_id
                        WHERE a.maintenance_id=?
                        """, Long.class, maintenance.id());
                if (assigned.stream().anyMatch(id -> id != branchId)) throw ContractException.notFound();
                yield null;
            }
        };
    }

    private long insert(long courtId, CourtPlan plan, Locked locked) {
        Long bookingId = null;
        Long maintenanceId = null;
        Long tournamentId = null;
        Integer matchNo = null;
        LocalDateTime deadline = null;
        switch (plan.owner()) {
            case Booking booking -> {
                bookingId = booking.id();
                if (booking.online()) deadline = locked.onlineHoldUntil(plan.slot());
            }
            case Maintenance maintenance -> maintenanceId = maintenance.id();
            case Match match -> {
                tournamentId = match.tournamentId();
                matchNo = match.matchNo();
            }
        }
        return store.sql().queryForObject("""
                INSERT dbo.court_allocation (court_id,booking_id,maintenance_id,match_tournament_id,match_no,
                    starts_at,ends_at,allocation_status,hold_expires_at)
                OUTPUT INSERTED.allocation_id VALUES (?,?,?,?,?,?,?,?,?)
                """, Long.class, courtId, bookingId, maintenanceId, tournamentId, matchNo,
                plan.slot().utcStart(), plan.slot().utcEnd(), deadline == null ? "allocated" : "held", deadline);
    }

    private Locked current(Decision decision) {
        if (!(decision instanceof Locked locked) || transaction() != locked.transaction()) {
            throw new IllegalStateException("CourtSchedule decision must be used in its original transaction");
        }
        return locked;
    }

    private Object transaction() {
        return TransactionSynchronizationManager.getResource(store.sql().getDataSource());
    }

    private record Locked(long branchId, String branchStatus, Map<Long, VenueStore.CourtRow> courts,
                          List<VenueStore.Hours> hours, LocalDateTime nowUtc, Object transaction)
            implements Decision {
        @Override
        public LocalDateTime onlineHoldUntil(VenueSlot slot) {
            var limit = nowUtc.plusMinutes(15);
            var start = slot.utcStart();
            var deadline = start.isBefore(limit) ? start : limit;
            if (!deadline.isAfter(nowUtc)) throw ContractException.scheduleConflict();
            return deadline;
        }
    }
}
