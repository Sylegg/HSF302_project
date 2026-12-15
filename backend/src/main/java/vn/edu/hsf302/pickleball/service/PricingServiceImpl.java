package vn.edu.hsf302.pickleball.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@Service
class PricingServiceImpl implements Pricing {
    private final VenueStore store;

    PricingServiceImpl(VenueStore store) { this.store = store; }

    @Override
    @Transactional
    public Quote quote(long branchId, long courtTypeId, VenueSlot slot, int courtCount) {
        store.branch(branchId, false);
        return calculate(slot, courtCount, rulesForDay(branchId, courtTypeId, slot.start().toLocalDate()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<VenueSlot, Quote> quotesForDay(long branchId, long courtTypeId, LocalDate date, List<VenueSlot> slots) {
        var rules = rulesForDay(branchId, courtTypeId, date);
        var result = new HashMap<VenueSlot, Quote>();
        for (var slot : slots) {
            try {
                result.put(slot, calculate(slot, 1, rules));
            } catch (ContractException error) {
                if (!"STATE_CONFLICT".equals(error.code())) throw error;
                // Leave intervals with missing or overlapping rates unavailable in the grid.
            }
        }
        return result;
    }

    private List<Rule> rulesForDay(long branchId, long courtTypeId, LocalDate date) {
        String dayGroup = date.getDayOfWeek().getValue() <= 5 ? "weekday" : "weekend";
        return store.sql().query("""
                SELECT pricing_rule_id, starts_at, ends_at, block_price
                FROM dbo.pricing_rule
                WHERE branch_id=? AND court_type_id=? AND day_group=? AND effective_from<=?
                  AND (effective_until IS NULL OR effective_until>=?)
                """, (r, i) -> new Rule(r.getLong(1), VenueStore.time(r, 2),
                VenueStore.time(r, 3), r.getBigDecimal(4)), branchId, courtTypeId, dayGroup, date, date);
    }

    static Quote calculate(VenueSlot slot, int count, List<Rule> rules) {
        if (count < 1 || Duration.between(slot.start(), slot.end()).toMinutes() < 60
                || !onBlock(slot.start().toLocalTime()) || !onBlock(slot.end().toLocalTime())) {
            throw ContractException.validation("Cần ít nhất một sân và ít nhất hai block 30 phút.");
        }
        var blocks = new ArrayList<Block>();
        BigDecimal total = BigDecimal.ZERO;
        for (var cursor = slot.start(); cursor.isBefore(slot.end()); cursor = cursor.plusMinutes(30)) {
            LocalTime start = cursor.toLocalTime();
            LocalTime end = start.plusMinutes(30);
            var matches = rules.stream().filter(rule -> !rule.start().isAfter(start) && !rule.end().isBefore(end)).toList();
            if (matches.size() > 1) {
                throw ContractException.stateConflict("Có nhiều biểu giá áp dụng cho cùng khung giờ.");
            }
            if (matches.isEmpty() || matches.getFirst().price().signum() <= 0) {
                throw ContractException.stateConflict("Chưa có biểu giá hợp lệ cho khung giờ này.");
            }
            var rule = matches.getFirst();
            var amount = rule.price().multiply(BigDecimal.valueOf(count)).setScale(0, RoundingMode.HALF_UP);
            blocks.add(new Block(rule.id(), cursor, count, rule.price(), amount));
            total = total.add(amount);
        }
        return new Quote(blocks, total, "VND");
    }

    static boolean onBlock(LocalTime time) {
        return time != null && time.getMinute() % 30 == 0 && time.getSecond() == 0 && time.getNano() == 0;
    }

    record Rule(long id, LocalTime start, LocalTime end, BigDecimal price) {}
}
