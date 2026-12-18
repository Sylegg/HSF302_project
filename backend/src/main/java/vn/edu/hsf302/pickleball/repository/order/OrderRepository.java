package vn.edu.hsf302.pickleball.repository.order;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.order.Order;

public interface OrderRepository extends JpaRepository<Order, Long> {

    interface OrderInfo {
        Long getOrderId();
        String getBookingStatus();
        String getCustomerName();
        String getCustomerPhone();
        java.math.BigDecimal getVoucherDiscount();
    }

    @Query(value = """
            SELECT o.order_id AS orderId,
                   b.booking_status AS bookingStatus,
                   CASE WHEN o.customer_account_id IS NOT NULL THEN a.display_name COLLATE DATABASE_DEFAULT
                        ELSE COALESCE(o.service_guest_name COLLATE DATABASE_DEFAULT, b.walk_in_name) END AS customerName,
                   CASE WHEN o.customer_account_id IS NOT NULL THEN a.phone_normalized COLLATE DATABASE_DEFAULT
                        ELSE COALESCE(o.service_guest_phone COLLATE DATABASE_DEFAULT, b.walk_in_phone) END AS customerPhone,
                   (SELECT SUM(v.discount_snapshot) FROM dbo.voucher_usage u
                    JOIN dbo.voucher v ON v.voucher_id = u.voucher_id
                    WHERE u.order_id = o.order_id AND u.usage_status IN ('held','used','restored')) AS voucherDiscount
            FROM dbo.orders o
            LEFT JOIN dbo.account a ON a.account_id = o.customer_account_id
            LEFT JOIN dbo.booking b ON b.booking_id = o.booking_id AND b.branch_id = o.branch_id
            WHERE o.order_id IN (:ids)
            """, nativeQuery = true)
    List<OrderInfo> findOrderInfo(@Param("ids") List<Long> ids);

    // Lock the booking before the order, in the same order as cancellation.
    @Query(value = """
            SELECT b.booking_status FROM dbo.booking b WITH (UPDLOCK, HOLDLOCK)
            WHERE b.booking_id = (SELECT o.booking_id FROM dbo.orders o
                    WHERE o.order_id = :orderId AND o.customer_account_id = :customerId)
            """, nativeQuery = true)
    Optional<String> lockCustomerBookingStatus(@Param("orderId") Long orderId, @Param("customerId") Long customerId);

    List<Order> findByBranchIdOrderByCreatedAtDesc(Long branchId);

    List<Order> findByBookingIdOrderByCreatedAtAsc(Long bookingId);

    Optional<Order> findByBookingIdAndOrderKind(Long bookingId, String orderKind);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.bookingId = :bookingId and o.orderKind = 'principal'")
    Optional<Order> findPrincipalForUpdate(@Param("bookingId") Long bookingId);

    List<Order> findByCustomerAccountIdOrderByCreatedAtDesc(Long customerAccountId);
}
