package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CollectionRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort.OrderInfo;
import vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort;

/** Các bút toán dùng chung giao dịch với Booking và Order. */
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class BookingLedger {
    private final JdbcTemplate sql;
    private final VoucherPaymentPort vouchers;

    public BookingLedger(JdbcTemplate sql, VoucherPaymentPort vouchers) {
        this.sql = sql;
        this.vouchers = vouchers;
    }

    public BigDecimal hold(long order, long customer, long voucher, BigDecimal total) {
        var values = sql.queryForList("""
                SELECT v.discount_snapshot FROM dbo.voucher v WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.voucher_offer f ON f.voucher_offer_id = v.voucher_offer_id
                WHERE v.voucher_id = ? AND v.customer_account_id = ? AND v.expires_at > SYSUTCDATETIME()
                  AND v.discount_snapshot > 0 AND v.discount_snapshot < ? AND f.min_order_amount <= ?
                  AND NOT EXISTS (SELECT 1 FROM dbo.voucher_usage u WITH (UPDLOCK, HOLDLOCK)
                      WHERE u.voucher_id = v.voucher_id AND u.usage_status IN ('held','used'))
                """, BigDecimal.class, voucher, customer, total, total);
        if (values.isEmpty()) throw ContractException.stateConflict("Voucher không còn hợp lệ cho đơn này.");
        sql.update("""
                INSERT dbo.voucher_usage (voucher_id, order_id, usage_status, held_at)
                VALUES (?, ?, 'held', SYSUTCDATETIME())
                """, voucher, order);
        subtractDiscount(order, values.getFirst());
        return total.subtract(values.getFirst());
    }

    public void subtractDiscount(long order, BigDecimal discount) {
        int changed = sql.update("""
                UPDATE dbo.orders SET amount_due = amount_due - ?
                WHERE order_id = ? AND order_status = 'awaiting_collection' AND amount_due > ?
                """, discount, order, discount);
        if (changed != 1) throw ContractException.stateConflict("Không thể áp dụng voucher.");
    }

    public BigDecimal discount(long booking) {
        return sql.queryForObject("""
                SELECT COALESCE(SUM(v.discount_snapshot),0) FROM dbo.orders o
                JOIN dbo.voucher_usage u ON u.order_id = o.order_id AND u.usage_status IN ('used','held')
                JOIN dbo.voucher v ON v.voucher_id = u.voucher_id
                WHERE o.booking_id = ? AND o.order_kind = 'principal'
                """, BigDecimal.class, booking);
    }

    public void consume(long order) {
        vouchers.consumeHeld(order);
    }

    public OrderInfo lockedOrder(long order) {
        return sql.query("""
                SELECT order_status, amount_due, currency FROM dbo.orders WITH (UPDLOCK,HOLDLOCK)
                WHERE order_id = ?
                """, (row, index) -> new OrderInfo(order, row.getString(1), row.getBigDecimal(2),
                row.getString(3).trim()), order).stream().findFirst().orElseThrow(ContractException::notFound);
    }

    public void collectAtVenue(OrderInfo original, long operator, CollectionRequest request) {
        var order = lockedOrder(original.orderId());
        String channel = request == null ? "cash" : request.channel();
        if (!"cash".equals(channel) && !"bank_transfer".equals(channel)) {
            throw ContractException.validation("Chọn tiền mặt hoặc chuyển khoản.");
        }
        if (order.amountDue().signum() <= 0 || (request != null && (request.observedAmount() == null
                || request.observedAmount().compareTo(order.amountDue()) != 0))) {
            throw ContractException.stateConflict("Số tiền thu phải bằng số tiền của đơn hiện tại.");
        }
        String evidence = request == null || request.evidenceRef() == null ? "" : request.evidenceRef().strip();
        boolean bank = "bank_transfer".equals(channel);
        if (bank && (evidence.isEmpty() || evidence.length() > 200)) {
            throw ContractException.validation("Cần mã giao dịch chuyển khoản đã xác minh.");
        }
        String reference = bank ? evidence : UUID.randomUUID().toString();
        if (bank && recorded(channel, reference)) {
            throw ContractException.stateConflict("Mã chuyển khoản đã được ghi nhận.");
        }
        long attempt = attempt(order, channel, reference, null);
        receipt(order, attempt, channel, reference, "operator=" + operator + ", " + reference, order.amountDue(), true);
    }

    public boolean recorded(String provider, String reference) {
        return !sql.queryForList("""
                SELECT financial_transaction_id FROM dbo.financial_transaction WITH (UPDLOCK,HOLDLOCK)
                WHERE provider_scope = ? AND external_reference = ?
                """, Long.class, provider, reference).isEmpty();
    }

    public long attempt(OrderInfo order, String channel, String reference, String providerReference) {
        return sql.queryForObject("""
                INSERT dbo.payment_attempt (order_id, channel, requested_amount, request_reference,
                    provider_attempt_reference, attempt_status, requested_at)
                OUTPUT inserted.payment_attempt_id VALUES (?, ?, ?, ?, ?, 'pending', SYSUTCDATETIME())
                """, Long.class, order.orderId(), channel, order.amountDue(), reference, providerReference);
    }

    public void receipt(OrderInfo order, long attempt, String provider, String reference,
                        String evidence, BigDecimal observed, boolean accepted) {
        long receipt = sql.queryForObject("""
                INSERT dbo.financial_transaction (payment_attempt_id, context_order_id, provider_scope,
                    external_reference, flow_kind, amount_observed, currency, verification_status,
                    reconciliation_status, evidence_reference, recorded_at, occurred_at)
                OUTPUT inserted.financial_transaction_id
                VALUES (?, ?, ?, ?, 'receipt', ?, ?, 'verified', ?, ?, SYSUTCDATETIME(), SYSUTCDATETIME())
                """, Long.class, attempt, order.orderId(), provider, reference, observed, order.currency(),
                accepted ? "not_required" : "pending", evidence);
        sql.update("""
                UPDATE dbo.payment_attempt SET attempt_status = ?, resolved_at = SYSUTCDATETIME()
                WHERE payment_attempt_id = ? AND attempt_status <> 'succeeded'
                """, accepted ? "succeeded" : "reconciliation", attempt);
        if (accepted) {
            sql.update("""
                    INSERT dbo.order_collection (order_id, financial_transaction_id, credited_at)
                    VALUES (?, ?, SYSUTCDATETIME())
                    """, order.orderId(), receipt);
        }
    }
}
