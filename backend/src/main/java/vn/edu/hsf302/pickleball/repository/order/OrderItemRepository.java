package vn.edu.hsf302.pickleball.repository.order;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.order.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderIdOrderByIdAsc(Long orderId);

    boolean existsByOrderIdAndFulfillmentStatusAndItemKindIn(
            Long orderId, String fulfillmentStatus, List<String> itemKinds);
}
