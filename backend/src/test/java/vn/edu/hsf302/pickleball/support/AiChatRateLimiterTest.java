package vn.edu.hsf302.pickleball.support;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class AiChatRateLimiterTest {
    @Test
    void limitsEachClientToTenRequestsPerMinute() {
        var limiter = new AiChatRateLimiter();

        for (int request = 0; request < 10; request++) {
            assertTrue(limiter.allow("192.0.2.1"));
        }

        assertFalse(limiter.allow("192.0.2.1"));
        assertTrue(limiter.allow("192.0.2.2"));
    }
}
