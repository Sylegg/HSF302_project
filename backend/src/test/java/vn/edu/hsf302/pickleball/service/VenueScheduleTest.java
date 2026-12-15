package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.access.AccessDeniedException;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

@ExtendWith(MockitoExtension.class)
class VenueScheduleTest {
    @Mock VenueStore store;
    @Mock VenueConfigurationService configuration;
    @Mock CourtSchedule schedule;
    @Mock Pricing pricing;
    @Mock ObjectProvider<CoachQuoteReader> coaches;
    @InjectMocks VenueOperationsServiceImpl operations;

    @Test
    void customerCannotReadScheduleAndStaffCannotReadAnotherBranch() {
        var date = LocalDate.of(2027, 1, 1);
        assertThatThrownBy(() -> operations.courtSchedule(new Actor(1L, "customer", null), 20L, date))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> operations.courtSchedule(new Actor(2L, "staff", 10L), 20L, date))
                .isInstanceOf(ContractException.class);
        verifyNoInteractions(store);
    }
}
