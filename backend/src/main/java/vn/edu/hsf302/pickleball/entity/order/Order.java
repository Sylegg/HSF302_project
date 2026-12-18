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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Nationalized;
import org.hibernate.type.SqlTypes;

@Entity
@Table(schema = "dbo", name = "orders")
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long id;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "customer_account_id")
    private Long customerAccountId;

    @Column(name = "created_by_account_id")
    private Long createdByAccountId;

    @Nationalized
    @Column(name = "service_guest_name", length = 160)
    private String serviceGuestName;

    @Nationalized
    @Column(name = "service_guest_phone", length = 32)
    private String serviceGuestPhone;

    @Column(name = "order_kind", nullable = false, length = 32)
    private String orderKind;

    @Column(name = "order_status", nullable = false, length = 32)
    private String orderStatus;

    @Column(name = "amount_due", nullable = false, precision = 19, scale = 4)
    private BigDecimal amountDue;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency", nullable = false, length = 3)
    private String currency;

    @Column(name = "service_completed_at")
    private LocalDateTime serviceCompletedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected Order() {}

    public static Order principalForBooking(
            Long branchId,
            Long bookingId,
            Long customerAccountId,
            Long createdByAccountId,
            BigDecimal amountDue,
            String currency,
            LocalDateTime createdAt
    ) {
        Order order = new Order();
        order.branchId = branchId;
        order.bookingId = bookingId;
        order.customerAccountId = customerAccountId;
        order.createdByAccountId = createdByAccountId;
        order.orderKind = "principal";
        order.orderStatus = "awaiting_collection";
        order.amountDue = normalizeMoney(amountDue);
        order.currency = normalizeCurrency(currency);
        order.createdAt = createdAt;
        return order;
    }

    public static Order principalForBooking(Long branchId, Long bookingId, Long customerAccountId,
                                            Long createdByAccountId, BigDecimal amountDue, String currency,
                                            LocalDateTime createdAt, String guestName, String guestPhone) {
        var order = principalForBooking(branchId, bookingId, customerAccountId, createdByAccountId,
                amountDue, currency, createdAt);
        order.serviceGuestName = guestName;
        order.serviceGuestPhone = guestPhone;
        return order;
    }

    public static Order additionalForBooking(
            Long branchId,
            Long bookingId,
            Long customerAccountId,
            Long createdByAccountId,
            BigDecimal amountDue,
            String currency,
            LocalDateTime createdAt
    ) {
        Order order = new Order();
        order.branchId = branchId;
        order.bookingId = bookingId;
        order.customerAccountId = customerAccountId;
        order.createdByAccountId = createdByAccountId;
        order.orderKind = "additional";
        order.orderStatus = "awaiting_collection";
        order.amountDue = normalizeMoney(amountDue);
        order.currency = normalizeCurrency(currency);
        order.createdAt = createdAt;
        return order;
    }

    public static Order standalone(
            Long branchId,
            Long customerAccountId,
            Long createdByAccountId,
            String guestName,
            String guestPhone,
            BigDecimal amountDue,
            String currency,
            LocalDateTime createdAt
    ) {
        Order order = new Order();
        order.branchId = branchId;
        order.bookingId = null;
        order.customerAccountId = customerAccountId;
        order.createdByAccountId = createdByAccountId;
        order.serviceGuestName = guestName;
        order.serviceGuestPhone = guestPhone;
        order.orderKind = "standalone";
        order.orderStatus = "awaiting_collection";
        order.amountDue = normalizeMoney(amountDue);
        order.currency = normalizeCurrency(currency);
        order.createdAt = createdAt;
        return order;
    }

    public Long getId() { return id; }
    public Long getBranchId() { return branchId; }
    public Long getBookingId() { return bookingId; }
    public Long getCustomerAccountId() { return customerAccountId; }
    public Long getCreatedByAccountId() { return createdByAccountId; }
    public String getServiceGuestName() { return serviceGuestName; }
    public String getServiceGuestPhone() { return serviceGuestPhone; }
    public String getOrderKind() { return orderKind; }
    public String getOrderStatus() { return orderStatus; }
    public BigDecimal getAmountDue() { return amountDue; }
    public String getCurrency() { return currency; }
    public LocalDateTime getServiceCompletedAt() { return serviceCompletedAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void updateAmountDue(BigDecimal amountDue) {
        this.amountDue = normalizeMoney(amountDue);
    }

    public void markCollected() {
        this.orderStatus = "collected";
    }

    public void markCompleted(LocalDateTime completedAt) {
        this.orderStatus = "completed";
        this.serviceCompletedAt = completedAt;
    }

    public void cancel() {
        this.orderStatus = "cancelled";
    }

    private static BigDecimal normalizeMoney(BigDecimal value) {
        return value.setScale(4, RoundingMode.HALF_UP);
    }

    private static String normalizeCurrency(String currency) {
        return (currency == null || currency.isBlank()) ? "VND" : currency.trim().toUpperCase();
    }
}