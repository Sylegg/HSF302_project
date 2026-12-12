package vn.edu.hsf302.pickleball.config;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class Utf8SafeBcryptPasswordEncoderTest {
    private final Utf8SafeBcryptPasswordEncoder encoder = new Utf8SafeBcryptPasswordEncoder();

    @Test
    void preservesCompatibilityWithExistingBcryptHashes() {
        String raw = "CourtLine2026";
        String legacyHash = new BCryptPasswordEncoder().encode(raw);

        assertTrue(encoder.matches(raw, legacyHash));
        assertFalse(encoder.matches("WrongPassword123", legacyHash));
    }

    @Test
    void supportsPasswordsWithinCharacterLimitThatExceedBcryptByteLimit() {
        String raw = "ắ".repeat(60) + "A1";
        String encoded = encoder.encode(raw);

        assertTrue(encoded.startsWith("{bcrypt-sha256}"));
        assertTrue(encoder.matches(raw, encoded));
        assertFalse(encoder.matches(raw + "wrong", encoded));
    }
}
