package vn.edu.hsf302.pickleball.service.order;

import java.math.BigDecimal;

public interface OrderPaymentPort {

    record OrderPayableSnapshot(
            Long orderId,
            Long branchId,
            Long bookingId,
            String orderKind,
            String orderStatus,
            BigDecimal amountDue,
            String currency
    ) {}

    OrderPayableSnapshot getPayableSnapshot(Long orderId);

    void markOrderCollected(Long orderId);
}