package vn.edu.hsf302.pickleball.controller.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AiChatApi {
    private AiChatApi() {}

    public record ChatRequest(
            @NotBlank(message = "Tin nhắn không được để trống.")
            @Size(max = 1000, message = "Tin nhắn không được vượt quá 1000 ký tự.")
            String message,
            @Size(max = 20, message = "Lịch sử trò chuyện quá dài.")
            List<@Valid HistoryMessage> history) {}

    public record HistoryMessage(
            @NotBlank
            @Pattern(regexp = "user|assistant|model")
            String role,
            @NotBlank
            @Size(max = 2000)
            String content) {}

    public record ChatResponse(String reply, String source, List<String> suggestions, String action) {
        public ChatResponse(String reply, String source, List<String> suggestions) {
            this(reply, source, suggestions, null);
        }
    }
}
