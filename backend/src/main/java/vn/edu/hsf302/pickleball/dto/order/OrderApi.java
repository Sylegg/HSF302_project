package vn.edu.hsf302.pickleball.dto.order;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class OrderApi {

    private OrderApi() {}

    public record ServiceLineRequest(
            @NotNull Long branchServiceOfferingId,
            @NotNull @DecimalMin(value = "0.001") BigDecimal quantity
    ) {}

    public record CreateAdditionalOrderRequest(
            @NotNull Long bookingId,
            Long customerAccountId,
            @NotEmpty List<@Valid ServiceLineRequest> items
    ) {}

    public record CreateCustomerAdditionalOrderRequest(
            @NotEmpty List<@Valid ServiceLineRequest> items
    ) {}

    public record CreateStandaloneOrderRequest(
            Long customerAccountId,
            @Size(max = 160) String guestName,
            @Size(max = 32) String guestPhone,
            @NotEmpty List<@Valid ServiceLineRequest> items
    ) {}

    public record RecordRentalReturnRequest(
            @NotNull @DecimalMin(value = "0.001") BigDecimal returnedQuantity
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderItemView(
            Long id,
            String itemKind,
            Long branchServiceOfferingId,
            Long coachReservationId,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal lineAmount,
            String fulfillmentStatus,
            LocalDateTime availabilityConfirmedAt,
            Long confirmedByAccountId,
            LocalDateTime servedAt,
            BigDecimal returnedQuantity,
            LocalDateTime returnedAt
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrderView(
            Long id,
            Long branchId,
            Long bookingId,
            Long customerAccountId,
            Long createdByAccountId,
            String serviceGuestName,
            String serviceGuestPhone,
            String orderKind,
            String orderStatus,
            BigDecimal amountDue,
            String currency,
            LocalDateTime serviceCompletedAt,
            LocalDateTime createdAt,
            List<OrderItemView> items
    ) {}
}