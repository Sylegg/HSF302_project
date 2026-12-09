package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hsf302.pickleball.dto.BookingRequestPayload;
import vn.edu.hsf302.pickleball.exception.ContractException;

@SpringBootTest(properties = {
        "spring.datasource.url=${DB_TEST_URL}",
        "spring.datasource.username=${DB_TEST_USER:}",
        "spring.datasource.password=${DB_TEST_PASSWORD:}"
})
@EnabledIfEnvironmentVariable(named = "DB_TEST_URL",
        matches = "(?i)jdbc:sqlserver://[^;]*;(?:(?!database(?:Name)?=)[^;]+;)*"
                + "databaseName=HSF302_Foundation_Test(?:;(?!(?:database(?:Name)?=))[^;]+)*;?")
class BookingRequestSqlServerTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired BookingRequestGuard guard;

    private long branchId;
    private long courtTypeId;
    private long courtId;
    private long customerId;
    private long staffId;

    @BeforeEach
    void fixture() {
        if (!"HSF302_Foundation_Test".equals(jdbc.queryForObject("SELECT DB_NAME()", String.class))) {
            throw new IllegalStateException("Explicit Foundation test database required");
        }
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            branchId = jdbc.queryForObject("""
                    INSERT dbo.branch (name, operating_status)
                    OUTPUT INSERTED.branch_id VALUES (N'Idempotency test', 'active')
                    """, Long.class);
            courtTypeId = jdbc.queryForObject("""
                    INSERT dbo.court_type (name) OUTPUT INSERTED.court_type_id VALUES (N'Test type')
                    """, Long.class);
            courtId = jdbc.queryForObject("""
                    INSERT dbo.court (branch_id, court_type_id, court_code, court_status)
                    OUTPUT INSERTED.court_id VALUES (?, ?, N'ITCH', 'active')
                    """, Long.class, branchId, courtTypeId);
            customerId = account("customer", null, "+12025550192");
            staffId = account("staff", branchId, "+12025550193");
        });
    }

    @AfterEach
    void removeFixtureRows() {
        if (branchId == 0) {
            return;
        }
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            jdbc.update("DELETE FROM dbo.court_allocation WHERE court_id = ?", courtId);
            jdbc.update("DELETE FROM dbo.orders WHERE branch_id = ?", branchId);
            jdbc.update("DELETE FROM dbo.booking WHERE branch_id = ?", branchId);
            jdbc.update("DELETE FROM dbo.account WHERE account_id IN (?, ?)", customerId, staffId);
            jdbc.update("DELETE FROM dbo.court WHERE court_id = ?", courtId);
            jdbc.update("DELETE FROM dbo.court_type WHERE court_type_id = ?", courtTypeId);
            jdbc.update("DELETE FROM dbo.branch WHERE branch_id = ?", branchId);
        });
    }

    @Test
    void customerReplayAndConcurrentSubmission() throws Exception {
        verifyReplay(customerId, customerId, null, null);
    }

    @Test
    void walkInReplayAndConcurrentSubmission() throws Exception {
        verifyReplay(staffId, null, "Khách Demo", "+12025550194");
    }

    @Test
    void rollbackDoesNotConsumeTheRequest() {
        UUID key = UUID.randomUUID();
        BookingRequestPayload intent = intent(customerId, null, null, 1);
        assertThatThrownBy(() -> new TransactionTemplate(transactions).executeWithoutResult(status -> {
            guard.execute(customerId, key, intent, () -> create(customerId, intent));
            throw new IllegalStateException("Injected failure after writing Booking and Order");
        })).isInstanceOf(IllegalStateException.class);
        for (String sql : counts()) {
            assertThat(jdbc.queryForObject(sql, Long.class, branchId)).isZero();
        }
        assertThat(replay(customerId, key, intent)).isPositive();
    }

    private void verifyReplay(long actor, Long customer, String name, String phone) throws Exception {
        UUID key = UUID.randomUUID();
        BookingRequestPayload intent = intent(customer, name, phone, 1);
        CountDownLatch start = new CountDownLatch(1);
        try (var tasks = Executors.newFixedThreadPool(2)) {
            var first = tasks.submit(() -> { start.await(); return replay(actor, key, intent); });
            var second = tasks.submit(() -> { start.await(); return replay(actor, key, intent); });
            start.countDown();
            long id = first.get(15, TimeUnit.SECONDS);
            assertThat(second.get(15, TimeUnit.SECONDS)).isEqualTo(id);
            assertThat(replay(actor, key, intent)).isEqualTo(id);
        }
        assertThatThrownBy(() -> replay(actor, key, intent(customer, name, phone, 2)))
                .isInstanceOfSatisfying(ContractException.class,
                        error -> assertThat(error.code()).isEqualTo("IDEMPOTENCY_CONFLICT"));
        for (String sql : counts()) {
            assertThat(jdbc.queryForObject(sql, Long.class, branchId)).isEqualTo(1L);
        }
    }

    private java.util.List<String> counts() {
        return java.util.List.of(
                "SELECT COUNT_BIG(*) FROM dbo.booking WHERE branch_id = ?",
                "SELECT COUNT_BIG(*) FROM dbo.orders WHERE branch_id = ?",
                """
                SELECT COUNT_BIG(*) FROM dbo.court_allocation a
                JOIN dbo.booking b ON b.booking_id = a.booking_id WHERE b.branch_id = ?
                """);
    }

    private long replay(long actor, UUID key, BookingRequestPayload intent) {
        return new TransactionTemplate(transactions)
                .execute(status -> guard.execute(actor, key, intent, () -> create(actor, intent)));
    }

    private BookingRequestPayload intent(Long customer, String name, String phone, int quantity) {
        return new BookingRequestPayload(branchId, courtTypeId, quantity,
                Instant.parse("2030-01-02T08:00:00Z"), Instant.parse("2030-01-02T09:00:00Z"),
                "at_venue", customer, name, phone, null);
    }

    private long account(String role, Long branch, String phone) {
        return jdbc.queryForObject("""
                INSERT dbo.account (role, staff_branch_id, phone_normalized, password_hash, account_status)
                OUTPUT INSERTED.account_id VALUES (?, ?, ?, 'inert-test-fixture', 'active')
                """, Long.class, role, branch, phone);
    }

    private long create(long actor, BookingRequestPayload intent) {
        long id = jdbc.queryForObject("""
                INSERT dbo.booking (branch_id, court_type_id, customer_account_id, created_by_account_id,
                    walk_in_name, walk_in_phone, source_kind, requested_court_count, starts_at, ends_at,
                    booking_status, collection_mode)
                OUTPUT INSERTED.booking_id VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 'at_venue')
                """, Long.class, branchId, courtTypeId, intent.customerAccountId(), actor,
                intent.walkInName(), intent.walkInPhone(),
                intent.customerAccountId() == null ? "walk_in" : "online",
                intent.courtCount(), Timestamp.from(intent.startsAt()), Timestamp.from(intent.endsAt()));
        jdbc.update("""
                INSERT dbo.orders (branch_id, booking_id, order_kind, order_status, amount_due, currency, created_at)
                VALUES (?, ?, 'principal', 'awaiting_collection', 100000, 'VND', SYSUTCDATETIME())
                """, branchId, id);
        jdbc.update("""
                INSERT dbo.court_allocation (court_id, booking_id, starts_at, ends_at, allocation_status)
                VALUES (?, ?, ?, ?, 'allocated')
                """, courtId, id, Timestamp.from(intent.startsAt()), Timestamp.from(intent.endsAt()));
        return id;
    }
}
