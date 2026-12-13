package vn.edu.hsf302.pickleball.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

/** Price snapshots for Booking and other callers. */
public interface Pricing {
    Quote quote(long branchId, long courtTypeId, VenueSlot slot, int courtCount);
    Map<VenueSlot, Quote> quotesForDay(long branchId, long courtTypeId, LocalDate date, List<VenueSlot> slots);

    record Block(long ruleId, LocalDateTime startsAt, int courtCount, BigDecimal unitPrice, BigDecimal amount) {}
    record Quote(List<Block> blocks, BigDecimal total, String currency) {
        public Quote { blocks = List.copyOf(blocks); }
    }
}
