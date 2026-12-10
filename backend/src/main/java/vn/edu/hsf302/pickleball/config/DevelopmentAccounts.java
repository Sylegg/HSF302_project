package vn.edu.hsf302.pickleball.config;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the three working accounts (admin / staff / customer) in the dev profile only.
 * The front-end login page maps the usernames admin, staff, customer to these phone identifiers.
 */
@Component
@Profile("dev")
class DevelopmentAccounts implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final String password;

    DevelopmentAccounts(JdbcTemplate jdbc, PasswordEncoder encoder,
            @Value("${DEV_SAMPLE_PASSWORD:123123}") String password) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (password.isEmpty()) {
            return;
        }
        String database = jdbc.queryForObject("SELECT DB_NAME()", String.class);
        if (!"HSF302_Foundation_Dev".equals(database) && !"HSF302_Foundation_Test".equals(database)) {
            throw new IllegalStateException("Sample accounts require a dedicated foundation dev/test database");
        }
        if (password.length() < 6 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("DEV_SAMPLE_PASSWORD must be 6 or more characters and at most 72 UTF-8 bytes");
        }
        Long branchId = jdbc.queryForObject(
                "SELECT MIN(branch_id) FROM dbo.branch WHERE name = N'Chi nhánh Demo'", Long.class);
        if (branchId == null) {
            throw new IllegalStateException("Development catalog seed is missing");
        }
        upsertAccount("admin", null, "+12025550100", "admin@gmail.com");
        upsertAccount("staff", branchId, "+12025550101", "staff@gmail.com");
        upsertAccount("customer", null, "+12025550102", "customer@gmail.com");
    }

    private void upsertAccount(String role, Long branchId, String phone, String email) {
        String hash = encoder.encode(password);
        int updated = jdbc.update("""
                UPDATE dbo.account SET email_normalized = ?, password_hash = ?, account_status = 'active'
                WHERE phone_normalized = ?
                """, email, hash, phone);
        if (updated > 0) {
            return;
        }
        jdbc.update("""
                INSERT dbo.account (role, staff_branch_id, phone_normalized, email_normalized,
                                    password_hash, account_status)
                SELECT ?, ?, ?, ?, ?, 'active'
                WHERE NOT EXISTS (SELECT 1 FROM dbo.account WITH (UPDLOCK, HOLDLOCK)
                                  WHERE phone_normalized = ? OR email_normalized = ?)
                """, role, branchId, phone, email, hash, phone, email);
    }
}
