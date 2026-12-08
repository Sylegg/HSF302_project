package vn.edu.hsf302.pickleball.venue;

import java.math.BigDecimal;

/** Optional read port for the Coaches module. Implementation and coach pricing policy remain there. */
public interface CoachQuoteReader {
    Result quote(long branchId, long coachId, VenueSlot slot);
    record Result(boolean available, BigDecimal fee) {}
}
