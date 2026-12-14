package vn.edu.hsf302.pickleball.service.booking.port;

import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.exception.ContractException;

/**
 * Minimal principal-Order bridge written directly against dbo.orders / dbo.order_item until the
 * Order module exposes its own service. One court_fee line per Booking.
 */
@Component
class JdbcOrderBookingPort implements OrderBookingPort {
    private final JdbcTemplate sql;

    private final vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort vouchers;

    JdbcOrderBookingPort(JdbcTemplate sql, vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort vouchers) {
        this.sql = sql;
        this.vouchers = vouchers;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public long createForBooking(long bookingId, long branchId, Long customerAccountId, Long createdByAccountId,
                                 String guestName, String guestPhone, BigDecimal amount) {
        long orderId = sql.queryForObject("""
                INSERT dbo.orders (branch_id, booking_id, customer_account_id, created_by_account_id,
                                   service_guest_name, service_guest_phone, order_kind, order_status,
                                   amount_due, currency, created_at)
                OUTPUT INSERTED.order_id
                VALUES (?, ?, ?, ?, ?, ?, 'principal', 'awaiting_collection', ?, 'VND', SYSUTCDATETIME())
                """, Long.class, branchId, bookingId, customerAccountId, createdByAccountId, guestName, guestPhone, amount);
        sql.update("""
                INSERT dbo.order_item (order_id, item_kind, quantity, unit_price, line_amount, fulfillment_status)
                VALUES (?, 'court_fee', 1, ?, ?, 'confirmed')
                """, orderId, amount, amount);
        return orderId;
    }

    /** Đổi giá sân của Order chính và giữ các khoản HLV đã ghi. */
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void updateAmount(long bookingId, BigDecimal amount) {
        var order = find(bookingId).orElseThrow();
        sql.update("""
                UPDATE dbo.orders SET amount_due = ? + (SELECT COALESCE(SUM(line_amount), 0)
                    FROM dbo.order_item WHERE order_id = ? AND item_kind <> 'court_fee') WHERE order_id = ?
                """, amount, order.orderId(), order.orderId());
        sql.update("""
                UPDATE dbo.order_item SET unit_price = ?, line_amount = ?
                WHERE order_id = ? AND item_kind = 'court_fee'
                """, amount, amount, order.orderId());
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelForBooking(long bookingId) {
        find(bookingId).filter(order -> !order.collected()).ifPresent(order -> vouchers.releaseHeld(order.orderId()));
        sql.update("""
                UPDATE dbo.orders SET order_status = 'cancelled'
                WHERE booking_id = ? AND order_kind = 'principal' AND order_status IN ('draft', 'awaiting_collection')
                """, bookingId);
        sql.update("""
                UPDATE i SET fulfillment_status = 'cancelled' FROM dbo.order_item i
                JOIN dbo.orders o ON o.order_id = i.order_id
                WHERE o.booking_id = ? AND o.order_kind = 'principal' AND o.order_status = 'cancelled'
                """, bookingId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void markCollected(long bookingId) {
        long orderId = sql.queryForObject("""
                SELECT order_id FROM dbo.orders WITH (UPDLOCK, HOLDLOCK)
                WHERE booking_id = ? AND order_kind = 'principal' AND order_status IN ('draft', 'awaiting_collection')
                """, Long.class, bookingId);
        int updated = sql.update("""
                UPDATE dbo.orders SET order_status = 'collected' WHERE order_id = ?
                    AND NOT EXISTS (SELECT 1 FROM dbo.order_item WHERE order_id = ?
                        AND item_kind IN ('rental', 'sale') AND fulfillment_status = 'pending')
                """, orderId, orderId);
        if (updated == 0) {
            throw ContractException.stateConflict("Cần xác nhận khả dụng của dịch vụ trước khi thu tiền.");
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void markCompleted(long bookingId) {
        var principal = sql.query("""
                SELECT order_id FROM dbo.orders WITH (UPDLOCK, HOLDLOCK)
                WHERE booking_id = ? AND order_kind = 'principal'
                """, (row, index) -> row.getLong("order_id"), bookingId).stream().findFirst();
        if (principal.isEmpty()) {
            return;
        }
        long orderId = principal.get();
        sql.update("""
                UPDATE i SET fulfillment_status = 'fulfilled', served_at = SYSUTCDATETIME() FROM dbo.order_item i
                WHERE i.order_id = ? AND i.fulfillment_status = 'confirmed'
                  AND (i.item_kind = 'court_fee' OR EXISTS (
                      SELECT 1 FROM dbo.coach_reservation coach
                      WHERE coach.coach_reservation_id = i.coach_reservation_id
                        AND coach.reservation_status = 'completed'))
                """, orderId);
        sql.update("""
                UPDATE dbo.orders SET order_status = 'completed', service_completed_at = SYSUTCDATETIME()
                WHERE order_id = ? AND order_status = 'collected' AND NOT EXISTS (
                    SELECT 1 FROM dbo.order_item WHERE order_id = ?
                      AND fulfillment_status <> 'cancelled'
                      AND ((item_kind = 'rental' AND fulfillment_status <> 'returned')
                        OR (item_kind <> 'rental' AND fulfillment_status <> 'fulfilled')))
                """, orderId, orderId);
    }

    @Override
    public Optional<OrderInfo> find(long bookingId) {
        return sql.query("""
                SELECT order_id, order_status, amount_due, currency FROM dbo.orders
                WHERE booking_id = ? AND order_kind = 'principal'
                """, (r, i) -> new OrderInfo(r.getLong(1), r.getString(2), r.getBigDecimal(3), r.getString(4).trim()),
                bookingId).stream().findFirst();
    }
}
