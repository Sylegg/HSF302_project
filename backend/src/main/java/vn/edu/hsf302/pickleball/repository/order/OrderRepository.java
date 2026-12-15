package vn.edu.hsf302.pickleball.repository.order;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.order.Order;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByBranchIdOrderByCreatedAtDesc(Long branchId);

    List<Order> findByBookingIdOrderByCreatedAtAsc(Long bookingId);

    Optional<Order> findByBookingIdAndOrderKind(Long bookingId, String orderKind);

    List<Order> findByCustomerAccountIdOrderByCreatedAtDesc(Long customerAccountId);
}