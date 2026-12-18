package vn.edu.hsf302.pickleball.controller.ai;

import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatResponse;
import vn.edu.hsf302.pickleball.service.ai.AiChatService;
import vn.edu.hsf302.pickleball.support.AiChatRateLimiter;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping(path = "/api/v1/ai", produces = MediaType.APPLICATION_JSON_VALUE)
public class AiChatController {
    private final AiChatService chatService;
    private final AiChatRateLimiter rateLimiter;

    public AiChatController(AiChatService chatService, AiChatRateLimiter rateLimiter) {
        this.chatService = chatService;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping(path = "/chat", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ChatResponse chat(@Valid @RequestBody ChatRequest request, HttpServletRequest servletRequest) {
        if (!rateLimiter.allow(servletRequest.getRemoteAddr())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau.");
        }
        return chatService.chat(request);
    }
}
