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
                        @Value("${DEV_SAMPLE_PASSWORD:CourtLine@2026}") String password) {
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
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("DEV_SAMPLE_PASSWORD must be 12 or more characters and at most 72 UTF-8 bytes");
        }
        Long branchId = jdbc.queryForObject(
                "SELECT MIN(branch_id) FROM dbo.branch WHERE name = N'Chi nhánh Demo'", Long.class);
        if (branchId == null) {
            throw new IllegalStateException("Development catalog seed is missing");
        }
        insertAccount("admin", null, "CourtLine Admin", "+12025550100", "admin@example.invalid");
        insertAccount("staff", branchId, "CourtLine Staff", "+12025550101", "staff@example.invalid");
        insertAccount("customer", null, "CourtLine Customer", "+12025550102", "customer@example.invalid");
        insertAccount("customer", null, "CourtLine Partner", "+12025550103", "partner@example.invalid");

        insertAccount("admin", null, "Quản trị viên CourtLine", "0900000001", "admin@courtline.vn");
        insertAccount("staff", branchId, "Nhân viên CourtLine", "0900000002", "staff@courtline.vn");
        insertAccount("customer", null, "Khách hàng CourtLine", "0900000003", "khach@courtline.vn");
    }

    private void insertAccount(String role, Long branchId, String name, String phone, String email) {
        String encoded = encoder.encode(password);
        jdbc.update("""
                INSERT dbo.account (role, staff_branch_id, display_name, phone_normalized, email_normalized,
                                    password_hash, email_verified_at, account_status)
                SELECT ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'customer' THEN SYSUTCDATETIME() ELSE NULL END, 'active'
                WHERE NOT EXISTS (SELECT 1 FROM dbo.account WITH (UPDLOCK, HOLDLOCK)
                                  WHERE phone_normalized = ? OR email_normalized = ?)
                """, role, branchId, name, phone, email, encoded, role, phone, email);
        jdbc.update("""
                UPDATE dbo.account
                SET display_name=?,
                    password_hash=?,
                    account_status='active',
                    email_verified_at=CASE WHEN role='customer'
                        THEN COALESCE(email_verified_at,SYSUTCDATETIME()) ELSE email_verified_at END
                WHERE role=? AND phone_normalized=? AND email_normalized=?
                """, name, encoded, role, phone, email);
    }
}