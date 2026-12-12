package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.entity.booking.BookingPolicy;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@ExtendWith(MockitoExtension.class)
class VenueAvailabilityTest {
    private static final Actor CUSTOMER = new Actor(1L, "customer", null);
    private static final VenueSlot SLOT = new VenueSlot(LocalDateTime.of(2030, 1, 1, 8, 0),
            LocalDateTime.of(2030, 1, 1, 9, 0));
    private static final LocalDateTime START_UTC = LocalDateTime.of(2030, 1, 1, 1, 0);

    @Mock VenueStore store;
    @Mock VenueConfigurationService configuration;
    @Mock CourtSchedule schedule;
    @Mock Pricing pricing;
    @Mock ObjectProvider<CoachQuoteReader> coaches;
    @InjectMocks VenueOperationsServiceImpl operations;

    @Test
    void rejectsAnAlreadyStartedSlotAtAndAfterItsVietnamLocalStart() {
        when(store.branch(5L, false)).thenReturn("active");
        when(store.now()).thenReturn(START_UTC, START_UTC.plusSeconds(1));

        for (int check = 0; check < 2; check++) {
            assertThatThrownBy(() -> operations.availability(CUSTOMER, 5L, 3L, SLOT, 1, null, null, null))
                    .isInstanceOfSatisfying(ContractException.class, error -> {
                        assertThat(error.code()).isEqualTo("VALIDATION_FAILED");
                        assertThat(error.getMessage()).contains("đã bắt đầu hoặc đã qua");
                    });
        }
        verifyNoInteractions(schedule, pricing);
    }

    @Test
    void aFutureSlotStillUsesCourtSchedule() {
        when(store.branch(5L, false)).thenReturn("active");
        when(store.hours(5L)).thenReturn(List.of(new VenueStore.Hours(
                SLOT.start().getDayOfWeek().getValue(), LocalTime.of(8, 0), LocalTime.of(9, 0))));
        var now = START_UTC.minusSeconds(1);
        when(store.now()).thenReturn(now);
        when(schedule.availability(5L, 3L, SLOT)).thenReturn(new CourtSchedule.Availability(0, now));

        var view = operations.availability(CUSTOMER, 5L, 3L, SLOT, 1, null, null, null);

        assertThat(view.available()).isFalse();
        assertThat(view.quote()).isNull();
        verifyNoInteractions(pricing);
    }

    @Test
    void capacityUsesTheWholeSlotWithoutRequiringPricing() {
        futureSlotWithTwoCourts();

        var view = operations.courtCapacity(CUSTOMER, 5L, 3L, SLOT, 1);

        assertThat(view.available()).isTrue();
        assertThat(view.availableCourtCount()).isEqualTo(2);
        assertThat(view.quote()).isNull();
        verifyNoInteractions(pricing, coaches);
    }

    @Test
    void quoteExposesExactServerBlocksAndTotal() {
        futureSlotWithTwoCourts();
        var price = new BigDecimal("50000.0000");
        var blockAmount = new BigDecimal("50000");
        when(pricing.quote(5L, 3L, SLOT, 1)).thenReturn(new Pricing.Quote(List.of(
                new Pricing.Block(1L, SLOT.start(), 1, price, blockAmount),
                new Pricing.Block(1L, SLOT.start().plusMinutes(30), 1, price, blockAmount)),
                new BigDecimal("100000"), "VND"));

        var quote = operations.availability(CUSTOMER, 5L, 3L, SLOT, 1, null, null, null).quote();
        assertThat(quote.total()).isEqualTo("100000");
        assertThat(quote.blocks()).containsExactly(
                new vn.edu.hsf302.pickleball.dto.VenueApi.PriceBlockView("08:00", "08:30", 1, "50000.0000", "50000"),
                new vn.edu.hsf302.pickleball.dto.VenueApi.PriceBlockView("08:30", "09:00", 1, "50000.0000", "50000"));
    }

    @Test
    void rejectsDayThirtyOneEvenWhenTheCourtHasHoursAndPricing() {
        // 23:30 UTC is already 06:30 the next day in Viet Nam.
        var now = LocalDateTime.of(2029, 12, 1, 23, 30);
        var invalid = new VenueSlot(SLOT.start().plusDays(1), SLOT.end().plusDays(1));
        when(store.branch(5L, false)).thenReturn("active");
        when(store.now()).thenReturn(now);

        assertThatThrownBy(() -> operations.availability(CUSTOMER, 5L, 3L, invalid, 1, null, null, null))
                .isInstanceOfSatisfying(ContractException.class, error -> {
                    assertThat(error.code()).isEqualTo("VALIDATION_FAILED");
                    assertThat(error.getMessage()).contains("30 ngày");
                });
        verifyNoInteractions(schedule, pricing);
    }

    @Test
    void capacityHonorsRequestedCountAndReportsTheRawNumberOfFreeCourtsAtDayThirty() {
        var now = LocalDateTime.of(2029, 12, 1, 23, 30);
        when(store.branch(5L, false)).thenReturn("active");
        when(store.hours(5L)).thenReturn(List.of(new VenueStore.Hours(
                SLOT.start().getDayOfWeek().getValue(), LocalTime.of(8, 0), LocalTime.of(9, 0))));
        when(store.now()).thenReturn(now);
        when(schedule.availability(5L, 3L, SLOT)).thenReturn(new CourtSchedule.Availability(2, now));

        var view = operations.courtCapacity(CUSTOMER, 5L, 3L, SLOT, 3);
        assertThat(view.available()).isFalse();
        assertThat(view.availableCourtCount()).isEqualTo(2);
        assertThat(view.maxCourtsPerBooking()).isEqualTo(BookingPolicy.MAX_COURTS_PER_BOOKING);
        assertThat(view.quote()).isNull();
        assertThat(operations.courtCapacity(CUSTOMER, 5L, 3L, SLOT, 2).available()).isTrue();
        verifyNoInteractions(pricing, coaches);
    }

    @Test
    void capacityAndQuoteRejectCountsOutsideBookingPolicy() {
        when(store.branch(5L, false)).thenReturn("active");
        for (int count : List.of(-1, 0, BookingPolicy.MAX_COURTS_PER_BOOKING + 1)) {
            assertThatThrownBy(() -> operations.courtCapacity(CUSTOMER, 5L, 3L, SLOT, count))
                    .isInstanceOfSatisfying(ContractException.class,
                            error -> assertThat(error.code()).isEqualTo("VALIDATION_FAILED"));
            assertThatThrownBy(() -> operations.availability(CUSTOMER, 5L, 3L, SLOT, count, null, null, null))
                    .isInstanceOfSatisfying(ContractException.class,
                            error -> assertThat(error.code()).isEqualTo("VALIDATION_FAILED"));
        }
        verifyNoInteractions(schedule, pricing);
    }

    private void futureSlotWithTwoCourts() {
        var now = START_UTC.minusSeconds(1);
        when(store.branch(5L, false)).thenReturn("active");
        when(store.now()).thenReturn(now);
        when(store.hours(5L)).thenReturn(List.of(new VenueStore.Hours(
                SLOT.start().getDayOfWeek().getValue(), LocalTime.of(8, 0), LocalTime.of(9, 0))));
        when(schedule.availability(5L, 3L, SLOT)).thenReturn(new CourtSchedule.Availability(2, now));
    }
}
