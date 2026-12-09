package vn.edu.hsf302.pickleball.service;

import java.security.MessageDigest;
import java.sql.Types;
import java.util.Objects;
import java.util.UUID;
import java.util.function.LongSupplier;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.BookingRequestPayload;
import vn.edu.hsf302.pickleball.exception.ContractException;

@Service
public class BookingRequestGuard {
    private final JdbcTemplate jdbc;

    public BookingRequestGuard(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Call after access and input checks, before taking resource locks. The writer
     * creates the Booking, principal Order and allocations in this transaction.
     * JPA callers flush the writer's inserts before returning the Booking ID.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public long execute(long actorId, UUID requestId, BookingRequestPayload intent, LongSupplier writer) {
        Objects.requireNonNull(requestId);
        byte[] fingerprint = intent.fingerprint();
        acquireLock(actorId, requestId);

        var previous = jdbc.query("""
                SELECT booking_id, booking_request_fingerprint
                FROM dbo.booking
                WHERE created_by_account_id = ?
                  AND booking_request_id = CONVERT(uniqueidentifier, ?)
                """, (row, index) -> new Previous(row.getLong(1), row.getBytes(2)),
                actorId, requestId.toString());
        if (!previous.isEmpty()) {
            Previous booking = previous.getFirst();
            if (!MessageDigest.isEqual(fingerprint, booking.fingerprint())) {
                throw ContractException.idempotencyConflict();
            }
            return booking.id();
        }

        long id = writer.getAsLong();
        int updated = jdbc.update("""
                UPDATE dbo.booking
                SET booking_request_id = CONVERT(uniqueidentifier, ?), booking_request_fingerprint = ?
                WHERE booking_id = ? AND created_by_account_id = ? AND branch_id = ?
                  AND booking_request_id IS NULL
                """, requestId.toString(), fingerprint, id, actorId, intent.branchId());
        if (updated != 1) {
            throw new IllegalStateException("Booking writer did not persist a new Booking for this actor and branch");
        }
        return id;
    }

    private void acquireLock(long actorId, UUID requestId) {
        Integer result = jdbc.execute((ConnectionCallback<Integer>) connection -> {
            // SQL Server starts the JDBC transaction on table access. A zero-row
            // read starts it before asking for a transaction-owned application lock.
            try (var statement = connection.createStatement();
                 var ignored = statement.executeQuery("SELECT TOP (0) booking_id FROM dbo.booking")) {
                // Read no booking data before the application lock.
            }
            try (var call = connection.prepareCall("{? = call sys.sp_getapplock(?, ?, ?, ?)}")) {
                call.registerOutParameter(1, Types.INTEGER);
                call.setString(2, "booking-request:" + actorId + ":" + requestId);
                call.setString(3, "Exclusive");
                call.setString(4, "Transaction");
                call.setInt(5, 5000);
                call.execute();
                return call.getInt(1);
            }
        });
        if (result == null || result < 0) {
            throw ContractException.temporarilyUnavailable();
        }
    }

    private record Previous(long id, byte[] fingerprint) {}
}
