package vn.edu.hsf302.pickleball.service;

import java.math.BigDecimal;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

/** Optional read port for the Coaches module. Implementation and coach pricing policy remain there. */
public interface CoachQuoteReader {
    Result quote(long branchId, long coachId, VenueSlot slot);
    record Result(boolean available, BigDecimal fee, String unavailableReason) {}
}
