package vn.edu.hsf302.pickleball.service.order;

import java.math.BigDecimal;
import java.util.List;

public interface OrderBookingPort {

    record PrincipalOrderLine(
            String itemKind,
            Long branchServiceOfferingId,
            Long coachReservationId,
            BigDecimal quantity,
            BigDecimal unitPrice
    ) {}

    record PrincipalOrderCommand(
            Long branchId,
            Long bookingId,
            Long customerAccountId,
            Long createdByAccountId,
            String currency,
            List<PrincipalOrderLine> lines
    ) {}

    record PrincipalOrderSummary(
            Long orderId,
            Long bookingId,
            String orderStatus,
            BigDecimal amountDue,
            String currency
    ) {}

    PrincipalOrderSummary createPrincipalOrder(PrincipalOrderCommand command);

    void cancelOrdersForBooking(Long bookingId);
}