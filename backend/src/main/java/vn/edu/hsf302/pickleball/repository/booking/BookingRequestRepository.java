package vn.edu.hsf302.pickleball.repository.booking;

import java.sql.Types;
import java.util.List;
import java.util.UUID;
import jakarta.persistence.EntityManager;
import org.hibernate.Session;
import org.springframework.stereotype.Repository;

@Repository
public class BookingRequestRepository {
    private final EntityManager em;

    public BookingRequestRepository(EntityManager em) {
        this.em = em;
    }

    public record Previous(Long id, byte[] fingerprint) {}

    public Integer acquireLock(long actorId, UUID requestId) {
        return em.unwrap(Session.class).doReturningWork(connection -> {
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
    }

    public List<Previous> findPrevious(long actorId, UUID requestId) {
        return em.createQuery("""
                select b.id, b.bookingRequestFingerprint from Booking b
                where b.createdByAccountId = :actor and b.bookingRequestId = :request
                """, Previous.class).setParameter("actor", actorId)
                .setParameter("request", requestId.toString()).getResultList();
    }

    public int bindRequest(long id, long actorId, long branchId, UUID requestId, byte[] fingerprint) {
        return em.createQuery("""
                update Booking b set b.bookingRequestId = :request, b.bookingRequestFingerprint = :fingerprint
                where b.id = :id and b.createdByAccountId = :actor and b.branchId = :branch
                  and b.bookingRequestId is null
                """).setParameter("request", requestId.toString()).setParameter("fingerprint", fingerprint)
                .setParameter("id", id).setParameter("actor", actorId).setParameter("branch", branchId)
                .executeUpdate();
    }
}
