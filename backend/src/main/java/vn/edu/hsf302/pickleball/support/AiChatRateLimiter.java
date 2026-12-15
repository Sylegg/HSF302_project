package vn.edu.hsf302.pickleball.support;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class AiChatRateLimiter {
    private static final int REQUESTS_PER_WINDOW = 10;
    private static final int MAX_CLIENTS = 10_000;
    private static final long WINDOW_NANOS = Duration.ofMinutes(1).toNanos();
    private final Map<String, Window> clients = new LinkedHashMap<>();

    public synchronized boolean allow(String clientAddress) {
        long now = System.nanoTime();
        clients.entrySet().removeIf(entry -> now - entry.getValue().startedAt() >= WINDOW_NANOS);
        String key = clientAddress == null || clientAddress.isBlank() ? "unknown" : clientAddress;
        Window window = clients.get(key);
        if (window == null) {
            if (clients.size() >= MAX_CLIENTS) {
                clients.remove(clients.keySet().iterator().next());
            }
            clients.put(key, new Window(now, 1));
            return true;
        }
        if (window.requests() >= REQUESTS_PER_WINDOW) return false;
        clients.put(key, new Window(window.startedAt(), window.requests() + 1));
        return true;
    }

    private record Window(long startedAt, int requests) {}
}
