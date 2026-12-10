package vn.edu.hsf302.pickleball.service.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class RecurringIdsTest {
    private static final UUID REQUEST = UUID.fromString("3f1d7f0e-8c4b-4d55-9a7e-2b6c1e0f9a11");
    private static final RecurringBookingService.Weekly THURSDAY =
            new RecurringBookingService.Weekly(4, LocalTime.of(18, 0), LocalTime.of(19, 30));

    private static RecurringBookingService.Session session(String date) {
        return new RecurringBookingService.Session(THURSDAY, LocalDate.parse(date), THURSDAY.start(), THURSDAY.end());
    }

    @Test
    void derivedIdIsStablePerSessionSoResubmitIsIdempotent() {
        assertThat(RecurringBookingService.derived(REQUEST, session("2030-01-03")))
                .isEqualTo(RecurringBookingService.derived(REQUEST, session("2030-01-03")));
    }

    @Test
    void derivedIdDiffersBetweenSessionsAndSeriesRequests() {
        var first = RecurringBookingService.derived(REQUEST, session("2030-01-03"));
        assertThat(RecurringBookingService.derived(REQUEST, session("2030-01-10"))).isNotEqualTo(first);
        assertThat(RecurringBookingService.derived(UUID.randomUUID(), session("2030-01-03"))).isNotEqualTo(first);
    }

    @Test
    void sessionKeyMatchesTheChoiceKeyFormat() {
        assertThat(RecurringBookingService.key(session("2030-01-03")))
                .isEqualTo(RecurringBookingService.key(LocalDate.parse("2030-01-03"), "18:00", "19:30"));
    }
}
