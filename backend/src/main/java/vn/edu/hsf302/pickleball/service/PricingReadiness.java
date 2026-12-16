package vn.edu.hsf302.pickleball.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceAlert;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceGap;
import vn.edu.hsf302.pickleball.dto.VenueApi.PricingTypeReadiness;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

final class PricingReadiness {
    private PricingReadiness() {}

    record Rule(String id, String courtTypeId, String group, LocalTime start, LocalTime end,
                LocalDate from, LocalDate until, BigDecimal price) {
        boolean applies(LocalDate date) {
            return dayGroup(date).equals(group) && !date.isBefore(from) && (until == null || !date.isAfter(until));
        }
    }

    static PricingTypeReadiness inspect(String typeId, String name, int activeCourts, LocalDateTime now, LocalDate through,
                                        List<VenueStore.Hours> hours, List<Rule> branchRules) {
        var from = now.toLocalDate();
        var rules = branchRules.stream().filter(rule -> rule.courtTypeId().equals(typeId)).toList();
        var openGroups = new LinkedHashSet<String>();
        var pricedGroups = new LinkedHashSet<String>();
        var bookableGroups = new LinkedHashSet<String>();
        var gaps = new ArrayList<PriceGap>();
        for (var date = from; !date.isAfter(through); date = date.plusDays(1)) {
            LocalDate day = date;
            var effective = rules.stream().filter(rule -> rule.applies(day)).toList();
            var group = dayGroup(day);
            LocalTime previousPricedEnd = null;
            for (int minute = 0; minute + 30 < 24 * 60; minute += 30) {
                var start = LocalTime.ofSecondOfDay(minute * 60L);
                var end = start.plusMinutes(30);
                if (!withinHours(hours, day, start, end)) continue;
                openGroups.add(group);
                var matches = effective.stream().filter(rule -> !rule.start().isAfter(start) && !rule.end().isBefore(end)).toList();
                if (matches.size() == 1 && matches.getFirst().price().signum() > 0) {
                    pricedGroups.add(group);
                    if (day.atTime(start).isAfter(now)) {
                        if (start.equals(previousPricedEnd)) bookableGroups.add(group);
                        previousPricedEnd = end;
                    }
                } else {
                    addGap(gaps, day, start, end, matches.size() > 1 ? "overlap" : "missing");
                }
            }
        }
        var unpricedGroups = openGroups.stream().filter(group -> !pricedGroups.contains(group)).toList();
        var outside = new ArrayList<PriceAlert>();
        var expiring = new ArrayList<PriceAlert>();
        for (var rule : rules) {
            var first = rule.from().isAfter(from) ? rule.from() : from;
            // Weekly hours repeat. One week covers every weekday that can occur during this rule.
            for (int offset = 0; offset < 7; offset++) {
                var date = first.plusDays(offset);
                if (date.isAfter(through)) break;
                if (rule.applies(date) && !withinHours(hours, date, rule.start(), rule.end())) {
                    outside.add(new PriceAlert(rule.id(), date));
                    break;
                }
            }
            if (rule.until() != null && !rule.until().isBefore(from) && !rule.until().isAfter(through)) {
                expiring.add(new PriceAlert(rule.id(), rule.until()));
            }
        }
        return new PricingTypeReadiness(typeId, name, activeCourts, List.copyOf(openGroups), unpricedGroups,
                List.copyOf(bookableGroups), gaps, outside, expiring);
    }

    private static boolean withinHours(List<VenueStore.Hours> hours, LocalDate date, LocalTime start, LocalTime end) {
        return VenueStore.covers(hours, new VenueSlot(date.atTime(start), date.atTime(end)));
    }

    private static void addGap(List<PriceGap> gaps, LocalDate date, LocalTime start, LocalTime end, String reason) {
        if (!gaps.isEmpty()) {
            var previous = gaps.getLast();
            if (previous.date().equals(date) && previous.endTime().equals(start.toString()) && previous.reason().equals(reason)) {
                gaps.set(gaps.size() - 1, new PriceGap(date, previous.startTime(), end.toString(), reason));
                return;
            }
        }
        gaps.add(new PriceGap(date, start.toString(), end.toString(), reason));
    }

    private static String dayGroup(LocalDate date) {
        return date.getDayOfWeek().getValue() <= 5 ? "weekday" : "weekend";
    }
}
