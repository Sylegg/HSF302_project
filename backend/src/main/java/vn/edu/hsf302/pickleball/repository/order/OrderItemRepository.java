package vn.edu.hsf302.pickleball.repository.order;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.order.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderIdOrderByIdAsc(Long orderId);

    interface ServiceNameRow {
        Long getOfferingId();
        String getServiceName();
        String getImageUrl();
    }

    @Query(value = """
            SELECT o.branch_service_offering_id AS offeringId, s.name AS serviceName, o.image_url AS imageUrl
            FROM dbo.branch_service_offering o JOIN dbo.service s ON s.service_id = o.service_id
            WHERE o.branch_service_offering_id IN (:offeringIds)
            """, nativeQuery = true)
    List<ServiceNameRow> findServiceNames(@Param("offeringIds") List<Long> offeringIds);

    boolean existsByOrderIdAndFulfillmentStatusAndItemKindIn(
            Long orderId, String fulfillmentStatus, List<String> itemKinds);
}
