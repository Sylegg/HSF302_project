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
