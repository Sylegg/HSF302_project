package vn.edu.hsf302.pickleball.service.report;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.repository.report.ReportRepository;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;

class ReportsTest {
    private final ReportRepository repository = mock(ReportRepository.class);
    private final BranchRepository branches = mock(BranchRepository.class);
    private final Reports reports = new Reports(repository, branches);

    /** Kiểm tra kỳ theo giờ Việt Nam và thực thu sau hoàn. */
    @Test
    void calculatesNetCashForLocalDate() {
        LocalDate date = LocalDate.of(2026, 12, 11);
        LocalDateTime from = LocalDateTime.of(2026, 12, 10, 17, 0);
        LocalDateTime to = from.plusDays(1);
        when(branches.existsById(3L)).thenReturn(true);
        when(repository.cash(3L, from, to)).thenReturn(List.of(
                new ReportRepository.Cash(3, "VND", new BigDecimal("200000"), new BigDecimal("25000"))));
        when(repository.bookingCounts(3L, from, to, null)).thenReturn(List.of(
                new ReportRepository.BookingCount(3, "confirmed", 2)));

        var report = reports.readReport(new Actor(5, "staff", 3L), 3L, date, date, "day", null);

        assertEquals(1, report.periods().size());
        assertEquals(date, report.periods().getFirst().periodStart());
        assertEquals(new BigDecimal("175000"), report.periods().getFirst().netCash());
        assertEquals(Map.of("confirmed", 2L), report.periods().getFirst().bookingCountsByStatus());
    }

    /** Chặn Staff truy vấn chi nhánh khác trước khi đọc dữ liệu. */
    @Test
    void deniesCrossBranchReport() {
        LocalDate date = LocalDate.of(2026, 12, 11);
        assertThrows(AccessDeniedException.class, () ->
                reports.readReport(new Actor(5, "staff", 3L), 4L, date, date, "day", null));
        verifyNoInteractions(repository, branches);
    }
}
