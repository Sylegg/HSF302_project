package vn.edu.hsf302.pickleball.entity.order;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

@Entity
@Table(schema = "dbo", name = "order_item")
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_item_id")
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "item_kind", nullable = false, length = 32)
    private String itemKind;

    @Column(name = "branch_service_offering_id")
    private Long branchServiceOfferingId;

    @Column(name = "coach_reservation_id")
    private Long coachReservationId;

    @Column(name = "quantity", nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(name = "unit_price", nullable = false, precision = 19, scale = 4)
    private BigDecimal unitPrice;

    @Column(name = "line_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal lineAmount;

    @Column(name = "availability_confirmed_at")
    private LocalDateTime availabilityConfirmedAt;

    @Column(name = "confirmed_by_account_id")
    private Long confirmedByAccountId;

    @Column(name = "fulfillment_status", nullable = false, length = 32)
    private String fulfillmentStatus;

    @Column(name = "served_at")
    private LocalDateTime servedAt;

    @Column(name = "returned_quantity", precision = 12, scale = 3)
    private BigDecimal returnedQuantity;

    @Column(name = "returned_at")
    private LocalDateTime returnedAt;

    protected OrderItem() {}

    public static OrderItem courtFee(Long orderId, BigDecimal quantity, BigDecimal unitPrice) {
        return create(orderId, "court_fee", null, null, quantity, unitPrice);
    }

    public static OrderItem coachFee(Long orderId, Long coachReservationId, BigDecimal quantity, BigDecimal unitPrice) {
        return create(orderId, "coach_fee", null, coachReservationId, quantity, unitPrice);
    }

    public static OrderItem serviceOffering(
            Long orderId,
            String itemKind,
            Long branchServiceOfferingId,
            BigDecimal quantity,
            BigDecimal unitPrice
    ) {
        return create(orderId, itemKind, branchServiceOfferingId, null, quantity, unitPrice);
    }

    private static OrderItem create(
            Long orderId,
            String itemKind,
            Long branchServiceOfferingId,
            Long coachReservationId,
            BigDecimal quantity,
            BigDecimal unitPrice
    ) {
        BigDecimal qty = quantity.setScale(3, RoundingMode.HALF_UP);
        BigDecimal price = unitPrice.setScale(4, RoundingMode.HALF_UP);
        BigDecimal total = price.multiply(qty).setScale(4, RoundingMode.HALF_UP);

        OrderItem item = new OrderItem();
        item.orderId = orderId;
        item.itemKind = itemKind;
        item.branchServiceOfferingId = branchServiceOfferingId;
        item.coachReservationId = coachReservationId;
        item.quantity = qty;
        item.unitPrice = price;
        item.lineAmount = total;
        item.fulfillmentStatus = "pending";
        return item;
    }

    public Long getId() { return id; }
    public Long getOrderId() { return orderId; }
    public String getItemKind() { return itemKind; }
    public Long getBranchServiceOfferingId() { return branchServiceOfferingId; }
    public Long getCoachReservationId() { return coachReservationId; }
    public BigDecimal getQuantity() { return quantity; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public BigDecimal getLineAmount() { return lineAmount; }
    public LocalDateTime getAvailabilityConfirmedAt() { return availabilityConfirmedAt; }
    public Long getConfirmedByAccountId() { return confirmedByAccountId; }
    public String getFulfillmentStatus() { return fulfillmentStatus; }
    public LocalDateTime getServedAt() { return servedAt; }
    public BigDecimal getReturnedQuantity() { return returnedQuantity; }
    public LocalDateTime getReturnedAt() { return returnedAt; }

    public void confirmAvailability(Long staffAccountId, LocalDateTime confirmedAt) {
        this.confirmedByAccountId = staffAccountId;
        this.availabilityConfirmedAt = confirmedAt;
        this.fulfillmentStatus = "confirmed";
    }

    public void markFulfilled(LocalDateTime servedAt) {
        this.servedAt = servedAt;
        this.fulfillmentStatus = "fulfilled";
    }

    public void recordRentalReturn(BigDecimal cumulativeReturnedQuantity, LocalDateTime returnedAt) {
        this.returnedQuantity = cumulativeReturnedQuantity.setScale(3, RoundingMode.HALF_UP);
        this.returnedAt = returnedAt;
        this.fulfillmentStatus = this.returnedQuantity.compareTo(quantity) >= 0 ? "returned" : "partially_returned";
    }

    public void cancel() {
        this.fulfillmentStatus = "cancelled";
    }
}