package vn.edu.hsf302.pickleball.repository.loyalty;

import java.time.Instant;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** JDBC helpers for Loyalty transactions: the database clock and the customer Account lock. */
@Repository
public class LoyaltyStore {
    private final JdbcTemplate sql;

    public LoyaltyStore(JdbcTemplate sql) {
        this.sql = sql;
    }

    /** Locks the Account row so concurrent redemptions of one customer are serialized before the balance check. */
    public boolean lockActiveCustomer(long accountId) {
        return !sql.queryForList("""
                SELECT account_id FROM dbo.account WITH (UPDLOCK, HOLDLOCK)
                WHERE account_id = ? AND role = 'customer' AND account_status = 'active'
                """, Long.class, accountId).isEmpty();
    }

    /** Database UTC time at DATETIME2(3) precision, read after the locks of the calling transaction. */
    public Instant nowUtc() {
        return sql.queryForObject("SELECT CONVERT(datetime2(3), SYSUTCDATETIME())",
                (row, index) -> row.getTimestamp(1).toLocalDateTime().toInstant(ZoneOffset.UTC));
    }
}
