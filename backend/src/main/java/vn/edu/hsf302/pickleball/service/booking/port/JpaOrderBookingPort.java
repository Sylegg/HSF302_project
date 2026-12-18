package vn.edu.hsf302.pickleball.service.booking.port;

import java.math.BigDecimal;
import java.util.Optional;
import vn.edu.hsf302.pickleball.repository.booking.BookingOrderRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.exception.ContractException;

/** Coordinates the principal order with the booking transaction and voucher lifecycle. */
@Component
class JpaOrderBookingPort implements OrderBookingPort {
    private final BookingOrderRepository orderStore;

    private final vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort vouchers;

    JpaOrderBookingPort(BookingOrderRepository orderStore, vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort vouchers) {
        this.orderStore = orderStore;
        this.vouchers = vouchers;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public long createForBooking(long bookingId, long branchId, Long customerAccountId, Long createdByAccountId,
                                 String guestName, String guestPhone, BigDecimal amount) {
        return orderStore.createForBooking(bookingId, branchId, customerAccountId, createdByAccountId,
                guestName, guestPhone, amount);
    }

    /** Đổi giá sân của Order chính và giữ các khoản HLV đã ghi. */
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void updateAmount(long bookingId, BigDecimal amount) {
        var order = find(bookingId).orElseThrow();
        orderStore.updateAmount(order.orderId(), amount);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelForBooking(long bookingId) {
        find(bookingId).filter(order -> !order.collected()).ifPresent(order -> vouchers.releaseHeld(order.orderId()));
        orderStore.cancelForBooking(bookingId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void markCollected(long bookingId) {
        int updated = orderStore.markCollected(bookingId);
        if (updated == 0) {
            throw ContractException.stateConflict("Cần xác nhận khả dụng của dịch vụ trước khi thu tiền.");
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void markCompleted(long bookingId) {
        orderStore.markCompleted(bookingId);
    }

    @Override
    public Optional<OrderInfo> find(long bookingId) {
        return orderStore.find(bookingId)
                .map(row -> new OrderInfo(row.orderId(), row.status(), row.amountDue(), row.currency()));
    }
}
