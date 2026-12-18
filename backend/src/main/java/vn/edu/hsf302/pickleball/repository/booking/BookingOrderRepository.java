package vn.edu.hsf302.pickleball.repository.booking;

import jakarta.persistence.EntityManager;
import jakarta.persistence.FlushModeType;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import vn.edu.hsf302.pickleball.entity.order.Order;
import vn.edu.hsf302.pickleball.entity.order.OrderItem;

@Repository
public class BookingOrderRepository {
    private final EntityManager em;

    public BookingOrderRepository(EntityManager em) {
        this.em = em;
    }

    public long createForBooking(long bookingId, long branchId, Long customerAccountId, Long createdByAccountId,
                                 String guestName, String guestPhone, BigDecimal amount) {
        var now = em.createQuery("select cast(function('sysutcdatetime') as LocalDateTime)", LocalDateTime.class)
                .getSingleResult();
        var order = Order.principalForBooking(branchId, bookingId, customerAccountId, createdByAccountId,
                amount, "VND", now, guestName, guestPhone);
        em.persist(order);
        var fee = OrderItem.courtFee(order.getId(), BigDecimal.ONE, amount);
        fee.confirmAvailability(null, null);
        em.persist(fee);
        // Both IDs are generated on insert. Subsequent bulk updates must not leave stale managed copies.
        em.detach(fee);
        em.detach(order);
        return order.getId();
    }

    public void updateAmount(long orderId, BigDecimal amount) {
        em.createQuery("""
                update Order o set o.amountDue = :amount + (select coalesce(sum(i.lineAmount), 0)
                    from OrderItem i where i.orderId = :id and i.itemKind <> 'court_fee')
                where o.id = :id
                """).setParameter("amount", amount).setParameter("id", orderId).executeUpdate();
        em.createQuery("""
                update OrderItem i set i.unitPrice = :amount, i.lineAmount = :amount
                where i.orderId = :id and i.itemKind = 'court_fee'
                """).setParameter("amount", amount).setParameter("id", orderId).executeUpdate();
    }

    public void cancelForBooking(long bookingId) {
        em.createQuery("""
                update Order o set o.orderStatus = 'cancelled'
                where o.bookingId = :booking and o.orderKind = 'principal'
                  and o.orderStatus in ('draft', 'awaiting_collection')
                """).setParameter("booking", bookingId).executeUpdate();
        em.createQuery("""
                update OrderItem i set i.fulfillmentStatus = 'cancelled'
                where i.orderId in (select o.id from Order o where o.bookingId = :booking
                    and o.orderKind = 'principal' and o.orderStatus = 'cancelled')
                """).setParameter("booking", bookingId).executeUpdate();
    }

    public int markCollected(long bookingId) {
        // SQL Server key-range lock must be held until the booking transaction ends.
        var orderId = em.createNativeQuery("""
                SELECT order_id FROM dbo.orders WITH (UPDLOCK, HOLDLOCK)
                WHERE booking_id = :booking AND order_kind = 'principal' AND order_status IN ('draft', 'awaiting_collection')
                """, Long.class).setParameter("booking", bookingId).setFlushMode(FlushModeType.COMMIT).getSingleResult();
        return em.createQuery("""
                update Order o set o.orderStatus = 'collected' where o.id = :id
                  and not exists (select 1 from OrderItem i where i.orderId = :id
                      and i.itemKind in ('rental', 'sale') and i.fulfillmentStatus = 'pending')
                """).setParameter("id", orderId).executeUpdate();
    }

    public void markCompleted(long bookingId) {
        var ids = em.createNativeQuery("""
                SELECT order_id FROM dbo.orders WITH (UPDLOCK, HOLDLOCK)
                WHERE booking_id = :booking AND order_kind = 'principal'
                """, Long.class).setParameter("booking", bookingId).setFlushMode(FlushModeType.COMMIT).getResultList();
        if (ids.isEmpty()) return;
        var orderId = ids.getFirst();
        em.createQuery("""
                update OrderItem i set i.fulfillmentStatus = 'fulfilled',
                    i.servedAt = cast(function('sysutcdatetime') as LocalDateTime)
                where i.orderId = :id and i.fulfillmentStatus = 'confirmed'
                  and (i.itemKind = 'court_fee' or exists (
                      select 1 from BookingCoachReservation r
                      where r.id = i.coachReservationId and r.status = 'completed'))
                """).setParameter("id", orderId).executeUpdate();
        em.createQuery("""
                update Order o set o.orderStatus = 'completed',
                    o.serviceCompletedAt = cast(function('sysutcdatetime') as LocalDateTime)
                where o.id = :id and o.orderStatus = 'collected' and not exists (
                    select 1 from OrderItem i where i.orderId = :id and i.fulfillmentStatus <> 'cancelled'
                      and ((i.itemKind = 'rental' and i.fulfillmentStatus <> 'returned')
                        or (i.itemKind <> 'rental' and i.fulfillmentStatus <> 'fulfilled')))
                """).setParameter("id", orderId).executeUpdate();
    }

    public record PrincipalOrder(Long orderId, String status, BigDecimal amountDue, String currency) {}

    public Optional<PrincipalOrder> find(long bookingId) {
        return em.createQuery("""
                select o.id, o.orderStatus, o.amountDue, trim(o.currency) from Order o
                where o.bookingId = :booking and o.orderKind = 'principal'
                """, PrincipalOrder.class).setParameter("booking", bookingId).getResultList().stream().findFirst();
    }
}
