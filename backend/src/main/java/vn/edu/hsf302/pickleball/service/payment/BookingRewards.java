package vn.edu.hsf302.pickleball.service.payment;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.service.booking.port.LoyaltyEventPort;

@Service
@Transactional(propagation = Propagation.MANDATORY)
public class BookingRewards implements LoyaltyEventPort {
    private final JdbcTemplate sql;

    public BookingRewards(JdbcTemplate sql) {
        this.sql = sql;
    }

    @Override
    public void onBookingCompleted(long bookingId) {
        var ids = sql.queryForList("""
                SELECT order_id FROM dbo.orders WHERE booking_id = ? AND order_status = 'completed'
                """, Long.class, bookingId);
        ids.forEach(this::award);
    }

    public void award(long orderId) {
        sql.update("""
                INSERT dbo.point_transaction (customer_account_id, source_order_id, point_kind, point_delta, recorded_at)
                SELECT o.customer_account_id, o.order_id, 'award', FLOOR(r.amount_observed / 10000), SYSUTCDATETIME()
                FROM dbo.orders o WITH (UPDLOCK,HOLDLOCK)
                JOIN dbo.order_collection c ON c.order_id = o.order_id
                JOIN dbo.financial_transaction r ON r.financial_transaction_id = c.financial_transaction_id
                WHERE o.order_id = ? AND o.order_status = 'completed' AND o.service_completed_at IS NOT NULL
                  AND o.customer_account_id IS NOT NULL AND r.currency = 'VND' AND r.amount_observed >= 10000
                  AND r.verification_status = 'verified' AND r.flow_kind = 'receipt'
                  AND NOT EXISTS (SELECT 1 FROM dbo.point_transaction p
                      WHERE p.source_order_id = o.order_id AND p.point_kind = 'award')
                  AND NOT EXISTS (SELECT 1 FROM dbo.financial_transaction f
                      WHERE f.original_collection_id = r.financial_transaction_id AND f.completed_at IS NOT NULL)
                """, orderId);
    }
}
