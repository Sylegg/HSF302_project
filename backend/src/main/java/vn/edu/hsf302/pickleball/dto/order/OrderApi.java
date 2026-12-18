package vn.edu.hsf302.pickleball.dto.order;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import vn.edu.hsf302.pickleball.support.PhoneValidation;

public final class OrderApi {

    private OrderApi() {}

    public record ServiceLineRequest(
            @NotNull(message = "Dịch vụ là bắt buộc.") @Positive(message = "Dịch vụ không hợp lệ.")
            Long branchServiceOfferingId,
            @NotNull(message = "Số lượng là bắt buộc.")
            @DecimalMin(value = "1", message = "Số lượng phải ít nhất là 1.")
            @Digits(integer = 3, fraction = 0, message = "Số lượng phải là số nguyên từ 1 đến 999.")
            BigDecimal quantity
    ) {}

    public record CreateAdditionalOrderRequest(
            @NotNull(message = "Booking là bắt buộc.") @Positive(message = "Booking không hợp lệ.") Long bookingId,
            Long customerAccountId,
            @NotEmpty(message = "Đơn hàng phải có ít nhất một dịch vụ.") List<@NotNull @Valid ServiceLineRequest> items
    ) {}

    public record CreateCustomerAdditionalOrderRequest(
            @NotEmpty(message = "Đơn hàng phải có ít nhất một dịch vụ.") List<@NotNull @Valid ServiceLineRequest> items
    ) {}

    public record CreateStandaloneOrderRequest(
            Long customerAccountId,
            @Size(max = 160, message = "Tên khách không được vượt quá 160 ký tự.") String guestName,
            @Pattern(regexp = PhoneValidation.FORMAT, message = PhoneValidation.MESSAGE) String guestPhone,
            @NotEmpty(message = "Đơn hàng phải có ít nhất một dịch vụ.") List<@NotNull @Valid ServiceLineRequest> items
    ) {}

    public record RecordRentalReturnRequest(
            @NotNull(message = "Số lượng trả là bắt buộc.")
            @DecimalMin(value = "1", message = "Tổng số lượng đã trả phải ít nhất là 1.")
            @Digits(integer = 3, fraction = 0, message = "Số lượng trả phải là số nguyên từ 1 đến 999.")
            BigDecimal returnedQuantity
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderItemView(
            Long id,
            String itemKind,
            Long branchServiceOfferingId,
            String serviceName,
            Long coachReservationId,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal lineAmount,
            String fulfillmentStatus,
            LocalDateTime availabilityConfirmedAt,
            Long confirmedByAccountId,
            LocalDateTime servedAt,
            BigDecimal returnedQuantity,
            LocalDateTime returnedAt,
            String imageUrl
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderView(
            Long id,
            Long branchId,
            Long bookingId,
            boolean canRequestServices,
            Long customerAccountId,
            Long createdByAccountId,
            String serviceGuestName,
            String serviceGuestPhone,
            String customerName,
            String customerPhone,
            BigDecimal voucherDiscount,
            String orderKind,
            String orderStatus,
            BigDecimal amountDue,
            String currency,
            LocalDateTime serviceCompletedAt,
            LocalDateTime createdAt,
            List<OrderItemView> items,
            OrderCollectionView collection
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderCollectionView(
            String financialTransactionId,
            BigDecimal collectedAmount,
            String currency,
            LocalDateTime recordedAt,
            String channel,
            BigDecimal refundedAmount
    ) {}
}
