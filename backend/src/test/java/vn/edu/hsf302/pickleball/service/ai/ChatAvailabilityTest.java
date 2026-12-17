package vn.edu.hsf302.pickleball.service.ai;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.HistoryMessage;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.service.*;
import vn.edu.hsf302.pickleball.service.coach.Coaches;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.BranchInfo;

class ChatAvailabilityTest {
    private final VenueConfigurationService config = mock(VenueConfigurationService.class);
    private final VenueOperationsService venues = mock(VenueOperationsService.class);
    private final Coaches coaches = mock(Coaches.class);
    private final CoachQuoteReader schedule = mock(CoachQuoteReader.class);
    private final ChatAvailability chat = new ChatAvailability(config, venues, coaches, schedule);
    private final List<BranchInfo> branches = List.of(new BranchInfo(2, "Chi nhánh Thủ Đức", List.of()));

    private void setup(boolean available) {
        when(config.courtTypes(eq(2L), any())).thenReturn(new PageView<>(
                List.of(new CourtTypeView("1", "Tiêu chuẩn", "")), 0, 10, 1));
        when(venues.availability(any(), eq(2L), eq(1L), any(), eq(1), isNull(), isNull(), isNull()))
                .thenReturn(new AvailabilityView("2", "1", available, available ? 3 : 0, 20,
                        available ? new QuoteView("90000", null, "90000", "VND", List.of()) : null, null, null));
    }

    @Test void courtThenCoachUsesTheSameWindowAndOnlyFreeCoaches() {
        setup(true);
        var query = "Giá sân Thủ Đức 21/12/2026 08:00-09:00";
        var first = chat.lookup(new ChatRequest(query, List.of()), branches);
        assertEquals("courtline", first.source());
        assertTrue(first.reply().contains("3 sân"));
        assertTrue(first.reply().contains("90.000"));
        when(coaches.options(2)).thenReturn(List.of(
                new Coaches.CoachOption("1","An",null,null,null,"100000"),
                new Coaches.CoachOption("2","Bình",null,null,null,"200000")));
        when(schedule.quote(eq(2L), eq(1L), any(VenueSlot.class)))
                .thenReturn(new CoachQuoteReader.Result(true, new BigDecimal("100000")));
        when(schedule.quote(eq(2L), eq(2L), any(VenueSlot.class)))
                .thenReturn(new CoachQuoteReader.Result(false, BigDecimal.ZERO));
        var next = chat.lookup(new ChatRequest("Còn HLV?", List.of(new HistoryMessage("user",query),
                new HistoryMessage("assistant",first.reply()))), branches);
        assertTrue(next.reply().contains("HLV An: 100.000"));
        assertFalse(next.reply().contains("Bình"));
        assertEquals(next.reply(), chat.lookup(new ChatRequest(first.suggestions().getFirst(), List.of()), branches).reply());
    }

    @Test void soldOutDoesNotOfferCoaches() {
        setup(false);
        var result = chat.lookup(new ChatRequest("HLV Thu Duc ngay mai 8h den 9h", List.of()), branches);
        assertTrue(result.reply().contains("hết sân"));
        verifyNoInteractions(coaches, schedule);
    }

    @Test void missingOrInvalidDetailsDoNotGuessAvailability() {
        var prompt = chat.lookup(new ChatRequest("Sân trống?", List.of()), branches);
        assertFalse(prompt.suggestions().isEmpty());
        assertTrue(chat.lookup(new ChatRequest("Giá sân Thủ Đức 31/02/2026 8h-9h", List.of()), branches)
                .reply().contains("không hợp lệ"));
        assertNull(chat.lookup(new ChatRequest("Giải đấu nào đang mở?", List.of()), branches));
        verifyNoInteractions(config, venues);
    }
}
