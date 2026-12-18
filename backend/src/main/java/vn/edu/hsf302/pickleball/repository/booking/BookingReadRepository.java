package vn.edu.hsf302.pickleball.repository.booking;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CoachSessionView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.PaymentView;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.PriceSummary;
import jakarta.persistence.EntityManager;
import jakarta.persistence.FlushModeType;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;

@Repository
public class BookingReadRepository {
    private final EntityManager em;

    public BookingReadRepository(EntityManager em) {
        this.em = em;
    }

    public record Contact(Long id, String name, String phone) {}

    public record Allocation(long courtId, String courtCode, String status, LocalDateTime holdExpiresAt) {}

    public Map<Long, Contact> contacts(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return em.createQuery("""
                select a.id, a.displayName, a.phone from Account a where a.id in :ids
                """, Contact.class).setParameter("ids", ids).getResultList().stream()
                .collect(java.util.stream.Collectors.toMap(Contact::id, c -> c));
    }

    // Checkout releases all final courts together. Exclude courts replaced earlier.
    public List<Allocation> visibleAllocations(long bookingId, int releasedLimit) {
        return rows(ALLOCATIONS, bookingId).setParameter("limit", releasedLimit).getResultList().stream()
                .map(r -> new Allocation(((Number) r[0]).longValue(), (String) r[1], (String) r[2],
                        r[3] == null ? null : LocalDateTime.ofInstant(instant(r[3]), ZoneOffset.UTC))).toList();
    }

    public String seriesForOccurrence(long occurrenceId) {
        return em.createQuery("select o.slot.series.id from RecurringOccurrence o where o.id = :id", Long.class)
                .setParameter("id", occurrenceId).getResultList().stream().findFirst().map(String::valueOf).orElse(null);
    }

    public Integer outstandingRentals(long bookingId) {
        return em.createQuery("""
                select coalesce(sum(i.quantity - coalesce(i.returnedQuantity, 0)), 0)
                from Order o join OrderItem i on i.orderId = o.id
                where o.bookingId = :id and o.orderStatus <> 'cancelled' and i.itemKind = 'rental'
                  and i.fulfillmentStatus in ('fulfilled','partially_returned')
                """, BigDecimal.class).setParameter("id", bookingId).getSingleResult().intValue();
    }

    public List<CoachSessionView> coachSessions(long bookingId) {
        return rows(COACH_SESSIONS, bookingId).getResultList().stream()
                .map(r -> new CoachSessionView(r[0].toString(), r[1].toString(), (String) r[2], (String) r[3],
                        (String) r[4], r[5] == null ? null : ((Number) r[5]).intValue(), money(r[6]),
                        instant(r[7]), instant(r[8]), (String) r[9], money(r[10]), instant(r[11]),
                        ((Number) r[12]).intValue() != 0)).toList();
    }

    public List<PaymentView> payments(long bookingId) {
        return rows(PAYMENTS, bookingId).getResultList().stream()
                .map(r -> new PaymentView(r[0].toString(), r[1].toString(), (String) r[2], instant(r[3]), money(r[4])))
                .toList();
    }

    public PriceSummary priceSummary(long bookingId) {
        return rows(PRICE_SUMMARY, bookingId).getResultList().stream().findFirst()
                .map(r -> new PriceSummary(money(r[0]), money(r[1]), money(r[2]), money(r[3]), money(r[4]), money(r[5])))
                .orElse(null);
    }

    public Map<Long, String> operatorNames(long bookingId) {
        var names = new java.util.HashMap<Long, String>();
        em.createQuery("""
                select distinct a.id, a.displayName from BookingHistory h join Account a on a.id = h.actorAccountId
                where h.bookingId = :booking and a.role in ('admin','staff')
                """, Object[].class).setParameter("booking", bookingId).getResultList()
                .forEach(row -> names.put((Long) row[0], (String) row[1]));
        return names;
    }

    public String branchName(long id) {
        return em.createQuery("select b.name from Branch b where b.id = :id", String.class)
                .setParameter("id", id).getResultList().stream().findFirst().orElse(null);
    }

    public String courtTypeName(long id) {
        return em.createQuery("select t.name from BookingCourtType t where t.id = :id", String.class)
                .setParameter("id", id).getResultList().stream().findFirst().orElse(null);
    }

    private static final String ALLOCATIONS = load("visible-allocations");
    private static final String COACH_SESSIONS = load("coach-sessions");
    private static final String PAYMENTS = load("payments");
    private static final String PRICE_SUMMARY = load("price-summary");

    private static String load(String name) {
        try {
            return new ClassPathResource("sql/booking/" + name + ".sql").getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    private org.hibernate.query.NativeQuery<Object[]> rows(String query, long bookingId) {
        return em.unwrap(org.hibernate.Session.class).createNativeQuery(query, Object[].class)
                .setFlushMode(FlushModeType.COMMIT).setParameter("booking", bookingId);
    }

    private static Instant instant(Object value) {
        if (value instanceof LocalDateTime utc) return utc.toInstant(ZoneOffset.UTC);
        return value == null ? null : ((Timestamp) value).toInstant();
    }

    private static String money(Object value) {
        return value == null ? null : ((BigDecimal) value).stripTrailingZeros().toPlainString();
    }
}
