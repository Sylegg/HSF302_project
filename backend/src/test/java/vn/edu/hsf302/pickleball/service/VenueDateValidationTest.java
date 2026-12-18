package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueApi.MaintenanceRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;

class VenueDateValidationTest {
    private final VenueStore store = mock(VenueStore.class);
    private final LocalDateTime midnight = LocalDateTime.parse("2026-12-31T17:00:00");

    @Test
    void rejectsPastAndJustStartedMaintenanceBeforeWriting() {
        var schedule = mock(CourtSchedule.class);
        var decision = mock(CourtSchedule.Decision.class);
        when(schedule.lock(eq(1L), anyList())).thenReturn(decision);
        when(decision.nowUtc()).thenReturn(midnight);
        var service = new VenueOperationsServiceImpl(store, null, schedule, null, null);
        for (var day : List.of("2026-12-31", "2027-01-01")) {
            var request = new MaintenanceRequest(List.of("1"), LocalDate.parse(day), "00:00", "01:00", "Bảo trì");
            assertThatThrownBy(() -> service.scheduleMaintenance(new Actor(1L, "admin", null), 1L, request))
                    .isInstanceOf(ContractException.class).hasMessageContaining("bắt đầu bảo trì");
        }
        verifyNoInteractions(store);
    }

    @Test
    void rejectsNewPriceForYesterdayAtVietnamMidnight() {
        var sql = mock(JdbcTemplate.class);
        when(store.sql()).thenReturn(sql);
        when(store.now()).thenReturn(midnight);
        when(sql.queryForList(anyString(), eq(Long.class), eq(2L))).thenReturn(List.of(2L));
        var service = new VenueConfigurationServiceImpl(store);
        var rule = new PriceRequest("2", "weekday", "08:00", "10:00", LocalDate.parse("2026-12-31"), null, "50000");
        assertThatThrownBy(() -> service.savePrice(1L, null, rule))
                .isInstanceOf(ContractException.class).hasMessageContaining("quá khứ");
    }
}
