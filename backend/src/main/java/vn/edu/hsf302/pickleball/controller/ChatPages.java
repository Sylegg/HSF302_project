package vn.edu.hsf302.pickleball.controller;

import static vn.edu.hsf302.pickleball.support.VenueValidation.*;
import static vn.edu.hsf302.pickleball.controller.Pages.*;

import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.controller.HtmlPage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.ai.AiChatService;
import vn.edu.hsf302.pickleball.support.AiChatRateLimiter;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;

@Controller
@HtmlPage
class ChatPages {
    private final AiChatService chat;
    private final AiChatRateLimiter limiter;

    ChatPages(AiChatService chat, AiChatRateLimiter limiter) {
        this.chat = chat;
        this.limiter = limiter;
    }

    @GetMapping("/chat")
    String form() { return "chat"; }

    @PostMapping("/chat")
    String ask(Model m,@Valid @ModelAttribute ChatRequest form,jakarta.servlet.http.HttpServletRequest request) {
        if (!limiter.allow(request.getRemoteAddr())) throw ContractException.validation("Hãy đợi một chút trước khi gửi tiếp.");
        m.addAttribute("answer",chat.chat(form));
        return "chat";
    }
}
