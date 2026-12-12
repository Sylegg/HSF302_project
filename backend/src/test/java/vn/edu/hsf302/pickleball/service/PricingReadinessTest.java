package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceAlert;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceGap;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore.Hours;

class PricingReadinessTest {
    private final LocalDate friday = LocalDate.of(2026, 12, 11);
    private final LocalDate saturday = friday.plusDays(1);
    private final LocalDate monday = friday.plusDays(3);

    @Test
    void flagsWeekendGapAndExpiryWithoutMarkingWeekdaysUnbookable() {
        var result = PricingReadiness.inspect("1", "Court", 1, friday.atStartOfDay(), monday,
                List.of(hours(1, "08:00", "10:00"), hours(5, "08:00", "10:00"), hours(6, "08:00", "10:00")),
                List.of(rule("11", "weekday", "08:00", "10:00", friday, friday),
                        rule("12", "weekend", "00:00", "03:00", saturday, null)));

        assertThat(result.openGroups()).containsExactly("weekday", "weekend");
        assertThat(result.unpricedGroups()).containsExactly("weekend");
        assertThat(result.bookableGroups()).containsExactly("weekday");
        assertThat(result.gaps()).containsExactly(new PriceGap(saturday, "08:00", "10:00", "missing"),
                new PriceGap(monday, "08:00", "10:00", "missing"));
        assertThat(result.expiring()).containsExactly(new PriceAlert("11", friday));
        assertThat(result.outsideHours()).containsExactly(new PriceAlert("12", saturday));
    }

    @Test
    void adjacentValidBlocksAllowBookingButAnIsolatedThirtyMinutesDoesNot() {
        var hours = List.of(hours(5, "08:00", "08:30"), hours(5, "08:30", "09:00"));
        var first = rule("11", "weekday", "08:00", "08:30", friday, null);
        var second = rule("12", "weekday", "08:30", "09:00", friday, null);
        var oneBlock = PricingReadiness.inspect("1", "Court", 1, friday.atStartOfDay(), friday, hours, List.of(first));
        assertThat(oneBlock.bookableGroups()).isEmpty();
        assertThat(oneBlock.gaps()).containsExactly(new PriceGap(friday, "08:30", "09:00", "missing"));
        var ready = PricingReadiness.inspect("1", "Court", 1, friday.atStartOfDay(), friday, hours, List.of(first, second));
        assertThat(ready.bookableGroups()).containsExactly("weekday");
        assertThat(ready.gaps()).isEmpty();
    }

    @Test
    void excludesWarningsStartingAfterTheInspectionHorizon() {
        var beyond = monday.plusWeeks(1);
        var readiness = PricingReadiness.inspect("1", "Court", 1, friday.atStartOfDay(), monday,
                List.of(hours(1, "08:00", "09:00")),
                List.of(rule("11", "weekday", "00:00", "01:00", beyond, null)));

        assertThat(readiness.outsideHours()).isEmpty();
        assertThat(readiness.expiring()).isEmpty();
    }

    @Test
    void elapsedBlocksStillCountAsConfiguredButNoLongerMakeAPlayableHour() {
        var hours = List.of(hours(5, "08:00", "09:00"));
        var price = List.of(rule("11", "weekday", "08:00", "09:00", friday, friday));
        var atStart = PricingReadiness.inspect("1", "Court", 1, friday.atTime(8, 0), friday, hours, price);
        assertThat(atStart.openGroups()).containsExactly("weekday");
        assertThat(atStart.gaps()).isEmpty();
        assertThat(atStart.bookableGroups()).isEmpty();
        var oneMinuteEarlier = PricingReadiness.inspect("1", "Court", 1, friday.atTime(7, 59), friday, hours, price);
        assertThat(oneMinuteEarlier.bookableGroups()).containsExactly("weekday");
    }

    private static Hours hours(int weekday, String start, String end) {
        return new Hours(weekday, LocalTime.parse(start), LocalTime.parse(end));
    }

    private static PricingReadiness.Rule rule(String id, String group, String start, String end, LocalDate from, LocalDate until) {
        return new PricingReadiness.Rule(id, "1", group, LocalTime.parse(start), LocalTime.parse(end), from, until, BigDecimal.TEN);
    }
}
