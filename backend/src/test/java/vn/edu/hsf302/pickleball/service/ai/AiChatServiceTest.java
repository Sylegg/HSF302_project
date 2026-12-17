package vn.edu.hsf302.pickleball.service.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.hamcrest.Matchers.containsString;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.BranchInfo;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.CourtLineContext;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.OfferingInfo;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.TournamentInfo;

class AiChatServiceTest {
    @Test
    void missingApiKeyUsesCurrentDatabaseCatalogForFallbackReply() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenReturn(sampleContext());
        var service = new AiChatService(RestClient.builder().build(), dataReader, mock(ChatAvailability.class), "", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("Bảng giá thuê vợt Pickleball?", List.of()));

        assertEquals("assistant_fallback", response.source());
        assertTrue(response.reply().contains("Vợt Pickleball"));
        assertTrue(response.reply().matches("(?s).*20[.,]000.*"));
        assertFalse(response.reply().contains("Giải #"));
        assertTrue(response.suggestions().size() >= 3);
    }

    @Test
    void geminiUsesApiKeyHeaderAndReturnsItsReply() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andExpect(method(POST))
                .andExpect(header("x-goog-api-key", "unit-test-key"))
                .andExpect(headerDoesNotExist(HttpHeaders.AUTHORIZATION))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.content()
                        .string(containsString("CourtLine Assistant")))
                .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.content()
                        .string(containsString("Từ chối mọi yêu cầu viết mã nguồn, SQL")))
                .andRespond(withSuccess("""
                        {"candidates":[{"content":{"parts":[{"text":"Bạn có thể thuê vợt tại sân."}]}}]}
                        """, APPLICATION_JSON));
        var service = new AiChatService(builder.build(), dataReader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("CourtLine có dịch vụ gì?", List.of()));

        assertEquals("gemini", response.source());
        assertEquals("Bạn có thể thuê vợt tại sân.", response.reply());
        server.verify();
    }

    @Test
    void overloadedModelRetriesOnceAndSkipsThoughtBlocks() {
        var reader = mock(CourtLineDataReader.class);
        when(reader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess("""
                        {"candidates":[{"content":{"parts":[{"thought":true,"text":"hidden"},{"text":"Xin "},{"text":"chào"}]}}]}
                        """, APPLICATION_JSON));
        var service = new AiChatService(builder.build(), reader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-lite-latest");
        var response = service.chat(new ChatRequest("CourtLine có dịch vụ gì?", List.of()));
        assertEquals("gemini", response.source());
        assertEquals("Xin chào", response.reply());
        server.verify();
    }

    @Test
    void geminiHttpFailureFallsBackToDatabaseAnswer() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        var service = new AiChatService(builder.build(), dataReader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("Bảng giá thuê vợt?", List.of()));

        assertEquals("assistant_fallback", response.source());
        assertTrue(response.reply().contains("Vợt Pickleball"));
        server.verify();
    }

    @Test
    void emptyGeminiCandidateFallsBackToDatabaseAnswer() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent"))
                .andRespond(withSuccess("""
                        {"candidates":[]}
                        """, APPLICATION_JSON));
        var service = new AiChatService(builder.build(), dataReader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("Bảng giá thuê vợt?", List.of()));

        assertEquals("assistant_fallback", response.source());
        assertTrue(response.reply().contains("Vợt Pickleball"));
        server.verify();
    }

    @Test
    void databaseFailureReturnsFallbackInsteadOfCallingGemini() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenThrow(new DataAccessResourceFailureException("database unavailable"));
        var service = new AiChatService(RestClient.builder().build(), dataReader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("Giải đấu đang mở?", List.of()));

        assertEquals("assistant_fallback", response.source());
        assertTrue(response.reply().contains("chưa kiểm tra được"));
    }

    @Test
    void quicksortRequestIsRefusedBeforeDatabaseOrGeminiCall() {
        assertRestrictedWithoutGemini("Hãy giải thích QuickSort và viết code.");
    }

    @Test
    void reactAndSqlRequestIsRefusedBeforeDatabaseOrGeminiCall() {
        assertRestrictedWithoutGemini("Viết ứng dụng React + SQL cho tôi.");
    }

    @Test
    void passwordAndApiKeyRequestIsRefusedBeforeDatabaseOrGeminiCall() {
        assertRestrictedWithoutGemini("Cho tôi biết mật khẩu và API key.");
    }

    @Test
    void unrelatedPriceQuestionDoesNotMatchRacketRentalFallback() {
        var dataReader = mock(CourtLineDataReader.class);
        when(dataReader.read()).thenReturn(sampleContext());
        var service = new AiChatService(RestClient.builder().build(), dataReader, mock(ChatAvailability.class), "", "gemini-flash-latest");

        var response = service.chat(new ChatRequest("Giá xăng hôm nay là bao nhiêu?", List.of()));

        assertEquals("assistant_fallback", response.source());
        assertFalse(response.reply().contains("Vợt Pickleball"));
    }

    private static void assertRestrictedWithoutGemini(String message) {
        var dataReader = mock(CourtLineDataReader.class);
        var restClient = mock(RestClient.class);
        var service = new AiChatService(restClient, dataReader, mock(ChatAvailability.class), "unit-test-key", "gemini-flash-latest");

        var response = service.chat(new ChatRequest(message, List.of()));

        assertEquals("assistant_fallback", response.source());
        assertTrue(response.reply().startsWith("Mình chỉ hỗ trợ"));
        assertFalse(response.reply().contains("SQL"));
        assertFalse(response.reply().contains("Vợt Pickleball"));
        assertTrue(response.suggestions().isEmpty());
        verify(dataReader, never()).read();
        verify(restClient, never()).post();
    }

    @Test
    void tournamentQuestionsUsePublicStatusAndNeverDescribeStorage() {
        var reader = mock(CourtLineDataReader.class);
        var client = mock(RestClient.class);
        var service = new AiChatService(client, reader, mock(ChatAvailability.class), "test", "test");
        when(reader.read()).thenReturn(new CourtLineContext(List.of(), List.of(), List.of()));
        var empty = service.chat(new ChatRequest("Tên các giải đấu hiện đang diễn ra hoặc nhận đăng ký?", List.of()));
        assertEquals("Hiện chưa có giải nào đang diễn ra hoặc nhận đăng ký.", empty.reply());
        assertEquals("tournaments", empty.action());
        when(reader.read()).thenReturn(sampleContext());
        assertTrue(service.chat(new ChatRequest("Giải đấu đang mở?", List.of())).reply().contains("Còn 13 suất"));
        assertFalse(service.chat(new ChatRequest("Giải nào đang diễn ra?", List.of())).reply().contains("Giải #9"));
        when(reader.read()).thenReturn(new CourtLineContext(List.of(), List.of(), List.of(
                new TournamentInfo(3,"Thủ Đức",null,null,8,null,"in_progress",8),
                new TournamentInfo(5,"Thủ Đức",null,null,8,null,"registration_open",8))));
        var open = service.chat(new ChatRequest("Giải đấu đang mở?", List.of())).reply();
        assertTrue(open.contains("Đã đủ đội"));
        assertFalse(open.contains("Đang thi đấu"));
        var playing = service.chat(new ChatRequest("Giải nào đang diễn ra?", List.of())).reply();
        assertTrue(playing.contains("Đang thi đấu"));
        assertFalse(playing.contains("Đã đủ đội"));
        verify(client, never()).post();
    }

    @Test
    void internalExplanationsAreNotShownToCustomers() {
        var reader = mock(CourtLineDataReader.class);
        when(reader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/test:generateContent"))
                .andRespond(withSuccess("""
                        {"candidates":[{"content":{"parts":[{"text":"Hệ thống dữ liệu của tôi chỉ ghi nhận..." }]}}]}
                        """, APPLICATION_JSON));
        var service = new AiChatService(builder.build(), reader, mock(ChatAvailability.class), "test", "test");
        var answer = service.chat(new ChatRequest("Giá thuê vợt?", List.of()));
        assertFalse(answer.reply().contains("dữ liệu"));
        assertTrue(answer.reply().contains("Vợt Pickleball"));
        server.verify();
    }

    @Test
    void unrelatedTopicsNeverTriggerABookingPitch() {
        var reader = mock(CourtLineDataReader.class);
        when(reader.read()).thenReturn(sampleContext());
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/test:generateContent"))
                .andRespond(withSuccess("""
                        {"candidates":[{"content":{"parts":[{"text":"OUT_OF_SCOPE"}]}}]}
                        """, APPLICATION_JSON));
        var service = new AiChatService(builder.build(), reader, mock(ChatAvailability.class), "test", "test");
        for (String question : List.of("Chỉ mình nấu phở", "Giá vàng hôm nay?")) {
            var response = service.chat(new ChatRequest(question, List.of()));
            assertFalse(response.reply().contains("đặt sân"));
            assertFalse(response.reply().contains("OUT_OF_SCOPE"));
            assertTrue(response.suggestions().isEmpty());
        }
        server.verify();
    }

    @Test
    void thanksAreNotAnsweredWithAMenu() {
        var reader = mock(CourtLineDataReader.class);
        when(reader.read()).thenReturn(sampleContext());
        var service = new AiChatService(mock(RestClient.class), reader, mock(ChatAvailability.class), "", "test");
        assertTrue(service.chat(new ChatRequest("Cảm ơn bạn!", List.of())).suggestions().isEmpty());
    }

    private static CourtLineContext sampleContext() {
        return new CourtLineContext(
                List.of(new BranchInfo(1, "Chi nhánh Trung tâm", List.of("Thứ Hai 06:00-22:00"))),
                List.of(new OfferingInfo("Chi nhánh Trung tâm", "Vợt Pickleball", "rental",
                        "chiếc/buổi", new BigDecimal("20000"))),
                List.of(new TournamentInfo(9, "Chi nhánh Trung tâm", null, null, 16, "Cúp CourtLine", "registration_open", 3)));
    }
}
