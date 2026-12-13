package vn.edu.hsf302.pickleball.service;

import java.time.LocalDate;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

public interface VenueOperationsService {
    AvailabilityView availability(Actor actor, long branchId, long typeId, VenueSlot slot, int count, String coachId,
            String coachStart, String coachEnd);

    AvailabilityView courtCapacity(Actor actor, long branchId, long typeId, VenueSlot slot, int count);

    DayAvailability dayAvailability(Actor actor, long branchId, long typeId, LocalDate date, int durationMinutes);

    PageView<MaintenanceView> maintenance(Actor actor, long branchId, PageQuery page);

    CourtScheduleView courtSchedule(Actor actor, long branchId, LocalDate date);

    MaintenanceView scheduleMaintenance(Actor actor, long branchId, MaintenanceRequest request);
}
