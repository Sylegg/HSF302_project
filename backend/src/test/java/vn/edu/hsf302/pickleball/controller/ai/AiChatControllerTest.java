package vn.edu.hsf302.pickleball.controller.ai;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithAnonymousUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import vn.edu.hsf302.pickleball.config.SecurityConfiguration;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatResponse;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.ai.AiChatService;
import vn.edu.hsf302.pickleball.support.AiChatRateLimiter;

@ActiveProfiles({"dev","legacy-api"})
@WebMvcTest(AiChatController.class)
@Import(SecurityConfiguration.class)
class AiChatControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean AccountRepository accounts;
    @MockitoBean AiChatService chatService;
    @MockitoBean AiChatRateLimiter rateLimiter;

    @Test
    @WithAnonymousUser
    void guestCanSubmitChatAndReceiveFallbackResponse() throws Exception {
        when(rateLimiter.allow(any())).thenReturn(true);
        when(chatService.chat(any(ChatRequest.class))).thenReturn(
                new ChatResponse("Các chi nhánh đang hoạt động: Chi nhánh Demo.", "assistant_fallback",
                        java.util.List.of("Giải đấu đang mở?")));

        mvc.perform(post("/api/v1/ai/chat").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Chi nhánh đang hoạt động?"}
                                """))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.reply").isNotEmpty())
                .andExpect(jsonPath("$.source").value("assistant_fallback"))
                .andExpect(jsonPath("$.suggestions[0]").value("Giải đấu đang mở?"));
    }

    @Test
    void blankMessageReturnsBadRequest() throws Exception {
        mvc.perform(post("/api/v1/ai/chat").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"   "}
                                """))
                .andExpect(status().isBadRequest());
        verify(chatService, never()).chat(any(ChatRequest.class));
    }

    @Test
    void messageLongerThanOneThousandCharactersReturnsBadRequest() throws Exception {
        mvc.perform(post("/api/v1/ai/chat").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"" + "x".repeat(1001) + "\"}"))
                .andExpect(status().isBadRequest());
        verify(chatService, never()).chat(any(ChatRequest.class));
    }

    @Test
    void guestPostWithoutCsrfTokenIsRejected() throws Exception {
        mvc.perform(post("/api/v1/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Chi nhánh nào đang mở?"}
                                """))
                .andExpect(status().isForbidden());
        verify(chatService, never()).chat(any(ChatRequest.class));
    }
}
