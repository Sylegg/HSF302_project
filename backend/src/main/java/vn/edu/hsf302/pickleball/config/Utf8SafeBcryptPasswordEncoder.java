package vn.edu.hsf302.pickleball.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

final class Utf8SafeBcryptPasswordEncoder implements PasswordEncoder {
    private static final String PREHASH_PREFIX = "{bcrypt-sha256}";
    private static final String PREHASH_DOMAIN = "CourtLine BCrypt SHA-256:";
    private static final int BCRYPT_MAX_BYTES = 72;

    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();

    @Override
    public String encode(CharSequence rawPassword) {
        String raw = rawPassword.toString();
        if (raw.getBytes(StandardCharsets.UTF_8).length <= BCRYPT_MAX_BYTES) {
            return bcrypt.encode(raw);
        }
        return PREHASH_PREFIX + bcrypt.encode(prehash(raw));
    }

    @Override
    public boolean matches(CharSequence rawPassword, String encodedPassword) {
        if (encodedPassword == null) return false;
        String raw = rawPassword.toString();
        if (encodedPassword.startsWith(PREHASH_PREFIX)) {
            return bcrypt.matches(prehash(raw), encodedPassword.substring(PREHASH_PREFIX.length()));
        }
        if (raw.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) return false;
        return bcrypt.matches(raw, encodedPassword);
    }

    private String prehash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(PREHASH_DOMAIN.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
