package vn.edu.hsf302.pickleball.service;

import java.time.LocalDateTime;
import java.util.List;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

/** Mutations join the caller's transaction. Slots are local; decision and deadline timestamps are UTC. */
public interface CourtSchedule {
    /**
     * Lock the complete union before writing a Booking, Maintenance or Match.
     * Include old courts when rescheduling. Do not acquire additional Court locks after owner locks.
     */
    Decision lock(long branchId, List<Selection> selections);
    List<Long> checkAndAllocate(Decision decision, List<CourtPlan> plans);
    void release(Decision decision, List<Long> allocationIds);
    Availability availability(long branchId, long typeId, VenueSlot slot);

    interface Decision {
        LocalDateTime nowUtc();
        LocalDateTime onlineHoldUntil(VenueSlot slot);
    }

    sealed interface Selection permits ByType, SpecificCourts {}
    record ByType(long courtTypeId, int count) implements Selection {}
    record SpecificCourts(List<Long> courtIds) implements Selection {
        public SpecificCourts { courtIds = List.copyOf(courtIds); }
    }

    sealed interface Owner permits Booking, Maintenance, Match {}
    record Booking(long id, boolean online) implements Owner {}
    record Maintenance(long id) implements Owner {}
    record Match(long tournamentId, int matchNo) implements Owner {}
    record CourtPlan(VenueSlot slot, Owner owner, Selection selection) {}
    record Availability(int count, LocalDateTime checkedAtUtc) {}
}
