package vn.edu.hsf302.pickleball.controller.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.booking.BookingSelections.Selection;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.BookingRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.VenueOperationsService;
import vn.edu.hsf302.pickleball.service.booking.BookingRetry;
import vn.edu.hsf302.pickleball.service.booking.BookingService;

class BookingSelectionsTest {
    private final BookingSelections selections = new BookingSelections();
    private final Actor customer = new Actor(7L, "customer", null);
    private final LocalDate date = LocalDate.of(2026, 12, 16);
    private final Selection slot = new Selection("2", "1", date, "07:00", "10:00", 1);

    @Test
    void guestSelectionSurvivesLoginButIsBoundToSessionCustomerAndLifetime() {
        Instant now = Instant.parse("2026-12-15T12:00:00Z");
        String id = selections.remember(slot, new Actor(0L, "customer", null), now);
        assertThat(selections.require(id, customer, now)).isEqualTo(slot);
        assertThat(selections.require(id, customer, now.plusSeconds(599))).isEqualTo(slot);
        assertThatThrownBy(() -> selections.require(id, customer, now.plusSeconds(600)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> selections.require(id, new Actor(8L, "customer", null), now))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> new BookingSelections().require(id, customer, now))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void separateTabsKeepTheirSchedulesUntilTheSessionLimit() {
        Instant now = Instant.now();
        String first = selections.remember(slot, customer, now);
        Selection later = new Selection("3", "1", date.plusDays(1), "10:00", "11:00", 1);
        String second = selections.remember(later, customer, now);
        assertThat(selections.require(first, customer, now)).isEqualTo(slot);
        assertThat(selections.require(second, customer, now)).isEqualTo(later);
        for (int i = 0; i < 9; i++) selections.remember(slot, customer, now);
        assertThatThrownBy(() -> selections.require(first, customer, now)).isInstanceOf(ContractException.class);
        assertThat(selections.require(second, customer, now)).isEqualTo(later);
    }

    @Test
    void controllerOnlyForwardsTheStoredScheduleToTheIdempotentBookingService() {
        BookingService bookings = mock(BookingService.class);
        AccountPrincipal principal = mock(AccountPrincipal.class);
        when(principal.actor()).thenReturn(customer);
        BookingController controller = new BookingController(bookings, new BookingRetry(),
                mock(VenueOperationsService.class), selections);
        String id = selections.remember(slot, customer, Instant.now());
        for (Selection changed : List.of(
                new Selection("3", "1", date, "07:00", "10:00", 1),
                new Selection("2", "2", date, "07:00", "10:00", 1),
                new Selection("2", "1", date.plusDays(1), "07:00", "10:00", 1),
                new Selection("2", "1", date, "08:00", "10:00", 1),
                new Selection("2", "1", date, "07:00", "11:00", 1),
                new Selection("2", "1", date, "07:00", "10:00", 2))) {
            assertThatThrownBy(() -> controller.create(principal, request(id, changed)))
                    .isInstanceOf(ContractException.class);
        }
        assertThatThrownBy(() -> controller.create(principal, request(null, slot)))
                .isInstanceOf(ContractException.class);
        verifyNoInteractions(bookings);
        controller.create(principal, request(id, slot));
        controller.create(principal, request(id, slot));
        verify(bookings, times(2)).create(customer, request(id, slot));
    }

    private BookingRequest request(String id, Selection value) {
        return new BookingRequest(value.branchId(), value.courtTypeId(), value.date(),
                value.startTime(), value.endTime(), value.courtCount(), "at_venue", id, null);
    }
}
