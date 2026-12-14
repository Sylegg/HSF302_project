package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CollectionRequest;
import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.booking.BookingService;

@Service
@Transactional
public class OnlineCheckout {
    private final Vnpay gateway;
    private final BookingService bookings;
    private final BookingLedger ledger;
    private final JdbcTemplate sql;

    private final OrderPaymentPort payments;

    public OnlineCheckout(Vnpay gateway, BookingService bookings, BookingLedger ledger, JdbcTemplate sql, OrderPaymentPort payments) {
        this.payments = payments;
        this.gateway = gateway;
        this.bookings = bookings;
        this.ledger = ledger;
        this.sql = sql;
    }

    public void collectServices(Actor actor, long branch, long order, CollectionRequest request) {
        requireOperator(actor, branch);
        if (sql.queryForList("""
                SELECT order_id FROM dbo.orders WITH (UPDLOCK,HOLDLOCK)
                WHERE branch_id = ? AND order_id = ? AND order_kind IN ('additional','standalone')
                """, Long.class, branch, order).isEmpty()) throw ContractException.notFound();
        var current = ledger.lockedOrder(order);
        if (!"awaiting_collection".equals(current.status()) || request == null) {
            throw ContractException.stateConflict("Đơn dịch vụ chưa sẵn sàng hoặc đã thu tiền.");
        }
        ledger.collectAtVenue(current, actor.accountId(), request);
        payments.markOrderCollected(order);
    }

    private record Attempt(long id, String reference, BigDecimal amount, String status, LocalDateTime created) {}

    private LocalDateTime deadline(long booking) {
        return sql.queryForObject("""
                SELECT MIN(hold_expires_at) FROM dbo.court_allocation
                WHERE booking_id = ? AND allocation_status = 'held'
                """, LocalDateTime.class, booking);
    }

    private boolean ready(long order) {
        return sql.queryForList("""
                SELECT order_item_id FROM dbo.order_item WHERE order_id = ? AND fulfillment_status = 'pending'
                """, Long.class, order).isEmpty();
    }

    public String start(Actor actor, long orderId, String request, String ip) {
        if (!"customer".equals(actor.role())) throw ContractException.forbidden("Chỉ khách hàng được thanh toán.");
        if (!gateway.enabled()) throw ContractException.temporarilyUnavailable();
        if (request == null || request.isBlank() || request.length() > 200) {
            throw ContractException.invalidRequest("Thiếu mã yêu cầu thanh toán.");
        }
        long booking = sql.queryForList("""
                SELECT booking_id FROM dbo.orders WHERE order_id = ? AND customer_account_id = ?
                    AND order_kind = 'principal' AND booking_id IS NOT NULL
                """, Long.class, orderId, actor.accountId()).stream().findFirst().orElseThrow(ContractException::notFound);
        var locked = bookings.lock(booking, java.util.List.of());
        bookings.requireAccess(actor, locked.booking());
        var order = ledger.lockedOrder(orderId);
        var expiry = deadline(booking);
        var now = locked.decision().nowUtc();
        if (!locked.booking().isHeld() || expiry == null || !expiry.isAfter(now)
                || !"awaiting_collection".equals(order.status()) || !ready(orderId)
                || order.amountDue().signum() <= 0 || !"VND".equals(order.currency())) {
            throw ContractException.stateConflict("Đơn đã hết hạn hoặc chưa đủ điều kiện thanh toán.");
        }
        var previous = sql.query("""
                SELECT payment_attempt_id, provider_attempt_reference, requested_amount, attempt_status, requested_at
                FROM dbo.payment_attempt WHERE order_id = ? AND request_reference = ?
                """, (r,i) -> new Attempt(r.getLong(1), r.getString(2), r.getBigDecimal(3), r.getString(4),
                        r.getObject(5, LocalDateTime.class)), orderId, request);
        if (!previous.isEmpty()) {
            var attempt = previous.getFirst();
            if (!"pending".equals(attempt.status()) || attempt.amount().compareTo(order.amountDue()) != 0) {
                throw ContractException.idempotencyConflict();
            }
            return gateway.url(attempt.reference(), booking, order.amountDue(), ip, attempt.created(), expiry);
        }
        String reference = UUID.randomUUID().toString().replace("-", "");
        ledger.attempt(order, "online", request, reference);
        return gateway.url(reference, booking, order.amountDue(), ip, now, expiry);
    }

    // Only signed server notifications can change payment state. Browser return URLs are informational.
    public Map<String,String> notifyPayment(Map<String,String> params) {
        if (!gateway.verified(params)) return reply("97", "Invalid signature");
        if (!params.getOrDefault("vnp_ResponseCode", "").matches("[0-9]{2}")
                || !params.getOrDefault("vnp_TransactionStatus", "").matches("[0-9]{2}")
                || params.getOrDefault("vnp_TxnRef", "").isBlank()) return reply("99", "Incomplete notification");
        String ref = params.get("vnp_TxnRef");
        var targets = sql.query("""
                SELECT o.booking_id, o.order_id, a.payment_attempt_id, a.requested_amount
                FROM dbo.payment_attempt a JOIN dbo.orders o ON o.order_id = a.order_id
                WHERE a.provider_attempt_reference = ? AND a.channel = 'online' AND o.order_kind = 'principal'
                """, (r,i) -> new Target(r.getLong(1), r.getLong(2), r.getLong(3), r.getBigDecimal(4)), ref);
        if (targets.size() != 1) return reply("01", "Order not found");
        Target target = targets.getFirst();
        var locked = bookings.lock(target.booking(), java.util.List.of());
        var order = ledger.lockedOrder(target.order());
        if (!"00".equals(params.get("vnp_ResponseCode")) || !"00".equals(params.get("vnp_TransactionStatus"))) {
            sql.update("""
                    UPDATE dbo.payment_attempt SET attempt_status = 'failed', resolved_at = SYSUTCDATETIME()
                    WHERE payment_attempt_id = ? AND attempt_status = 'pending'
                    """, target.attempt());
            return reply("00", "Recorded");
        }
        String transaction = params.getOrDefault("vnp_TransactionNo", "");
        String amount = params.getOrDefault("vnp_Amount", "");
        if (!amount.matches("[0-9]{1,17}") || !transaction.matches("[0-9]{1,32}")) return reply("04", "Invalid data");
        if (ledger.recorded("vnpay", transaction)) return reply("02", "Already recorded");
        var observed = new BigDecimal(amount).movePointLeft(2);
        var expiry = deadline(target.booking());
        boolean matches = observed.compareTo(target.amount()) == 0 && observed.compareTo(order.amountDue()) == 0;
        boolean accepted = matches && locked.booking().isHeld() && expiry != null
                && expiry.isAfter(locked.decision().nowUtc()) && "awaiting_collection".equals(order.status())
                && ready(target.order());
        ledger.receipt(order, target.attempt(), "vnpay", transaction, ref, observed, accepted);
        if (accepted) bookings.confirmOnline(locked);
        return matches ? reply("00", "Recorded") : reply("04", "Invalid amount");
    }

    private record Target(long booking, long order, long attempt, BigDecimal amount) {}

    private static Map<String,String> reply(String code, String message) {
        return Map.of("RspCode", code, "Message", message);
    }
}
