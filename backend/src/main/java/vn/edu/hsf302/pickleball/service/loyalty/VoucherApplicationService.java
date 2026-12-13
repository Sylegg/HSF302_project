package vn.edu.hsf302.pickleball.service.loyalty;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.loyalty.VoucherApplicationApi.ApplyVoucherRequest;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.Voucher;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherOfferRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherUsageRepository;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.loyalty.port.VoucherPaymentPort;
import vn.edu.hsf302.pickleball.support.VenueValidation;

/**
 * UC-031. A voucher is held only on the principal Order of an online Booking that is still inside its payment
 * hold (OQ-011 decision for this release); at-venue Orders do not take vouchers. The discount lowers amount_due
 * while held, so the verified receipt still has to equal amount_due.
 */
@Service
public class VoucherApplicationService {
    private static final List<UsageStatus> EFFECTIVE = List.of(UsageStatus.HELD, UsageStatus.USED);

    private final BookingService bookings;
    private final PaymentLedgerStore ledger;
    private final LoyaltyStore store;
    private final VoucherRepository vouchers;
    private final VoucherOfferRepository offers;
    private final VoucherUsageRepository usages;
    private final VoucherPaymentPort voucherPayments;

    public VoucherApplicationService(BookingService bookings, PaymentLedgerStore ledger, LoyaltyStore store,
                                     VoucherRepository vouchers, VoucherOfferRepository offers,
                                     VoucherUsageRepository usages, VoucherPaymentPort voucherPayments) {
        this.bookings = bookings;
        this.ledger = ledger;
        this.store = store;
        this.vouchers = vouchers;
        this.offers = offers;
        this.usages = usages;
        this.voucherPayments = voucherPayments;
    }

    /**
     * Lock order: Booking (courts, coach, booking row), Order, customer Account, Voucher. branchId is set for the
     * operator route and null for the customer route.
     */
    @Transactional
    public void apply(Actor actor, Long branchId, long orderId, ApplyVoucherRequest request) {
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu áp voucher.");
        long voucherId = VenueValidation.id(request.voucherId());
        OrderRow order = ledger.findOrder(orderId).orElseThrow(ContractException::notFound);
        requireAccess(actor, branchId, order);
        if (!order.principal()) {
            throw ContractException.validation("Voucher chỉ áp dụng cho Order chính của Booking có phí sân.");
        }
        var locked = bookings.lock(order.bookingId(), List.of());
        order = ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        if (order.customerAccountId() == null) {
            throw ContractException.validation("Order không gắn tài khoản Customer nên không dùng được voucher.");
        }
        long customerId = order.customerAccountId();
        if (!store.lockActiveCustomer(customerId)) {
            throw ContractException.stateConflict("Tài khoản Customer của Order không còn hoạt động.");
        }
        Voucher voucher = vouchers.lockById(voucherId).orElseThrow(ContractException::notFound);
        if (voucher.getCustomerAccountId() != customerId) throw ContractException.notFound();

        var current = usages.lockByOrder(orderId, UsageStatus.HELD.code());
        if (current.isPresent()) {
            if (current.get().getVoucherId() == voucherId) return;
            throw ContractException.stateConflict("Order đã giữ một voucher khác. Mỗi Order chỉ dùng một voucher.");
        }
        if (usages.lockByOrder(orderId, UsageStatus.USED.code()).isPresent()) {
            throw ContractException.stateConflict("Order đã dùng voucher.");
        }

        if (!order.awaitingCollection() || ledger.collectionOf(orderId).isPresent()) {
            throw ContractException.stateConflict("Chỉ áp voucher cho Order đang chờ thu.");
        }
        if (!ledger.hasCourtFee(orderId)) {
            throw ContractException.validation("Voucher chỉ áp dụng cho Order có phí sân.");
        }
        var hold = ledger.holdState(order.bookingId(), locked.decision().nowUtc());
        if (!"online".equals(hold.collectionMode())) {
            throw ContractException.validation("Voucher chỉ áp dụng cho Booking thanh toán online ở bản hiện tại.");
        }
        if (!hold.onlineHoldValid()) {
            throw ContractException.conflict("HOLD_EXPIRED", "Booking không còn trong thời gian giữ chờ thanh toán.");
        }
        if (ledger.hasPendingAttempt(orderId)) {
            throw ContractException.stateConflict("Đã bắt đầu thanh toán online. Không thể áp voucher lúc này.");
        }

        var now = store.nowUtc();
        if (voucher.isExpired(now)) throw ContractException.validation("Voucher đã hết hạn.");
        if (!usages.findByVoucherIdInAndStatusIn(List.of(voucherId), EFFECTIVE).isEmpty()) {
            throw ContractException.stateConflict("Voucher đang được giữ hoặc đã dùng cho Order khác.");
        }
        BigDecimal discount = voucher.getDiscountSnapshot();
        BigDecimal minOrder = offers.findById(voucher.getVoucherOfferId()).map(offer -> offer.getMinOrderAmount())
                .orElse(BigDecimal.ZERO);
        if (order.amountDue().compareTo(minOrder) < 0) {
            throw ContractException.validation("Order chưa đạt giá trị tối thiểu " + minOrder.toPlainString()
                    + " " + order.currency() + " để dùng voucher này.");
        }
        if (order.amountDue().compareTo(discount) <= 0) {
            throw ContractException.validation("Số tiền phải trả sau giảm phải lớn hơn 0.");
        }
        if (order.amountDue().compareTo(ledger.lineTotal(orderId)) != 0) {
            throw ContractException.stateConflict("Số tiền Order không khớp các dòng hàng. Vui lòng tải lại Order.");
        }
        usages.saveAndFlush(new VoucherUsage(voucherId, orderId, now));
        ledger.adjustAmountDue(orderId, discount.negate());
    }

    /**
     * Releases the held voucher of an Order after a failed payment and gives the discount back to amount_due
     * while the Order is still payable. Points spent on the voucher are not returned (DEC-023).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean releaseHeld(long orderId) {
        var held = usages.lockByOrder(orderId, UsageStatus.HELD.code());
        if (held.isEmpty()) return false;
        BigDecimal discount = heldDiscount(held.get().getVoucherId());
        voucherPayments.releaseHeld(orderId);
        var order = ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        if (order.awaitingCollection() || "draft".equals(order.orderStatus())) {
            ledger.setAmountDue(orderId, restoredAmount(order.amountDue(), discount, ledger.lineTotal(orderId)));
        }
        return true;
    }

    /**
     * Called while crediting a receipt equal to amountDue. The voucher becomes used only if its discount is still
     * part of that amount; an amount recomputed without it (for example by a reschedule) releases the voucher.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void settleOnCollection(long orderId, BigDecimal collectedAmount) {
        var held = usages.lockByOrder(orderId, UsageStatus.HELD.code());
        if (held.isEmpty()) return;
        BigDecimal discount = heldDiscount(held.get().getVoucherId());
        if (discountStillApplied(collectedAmount, discount, ledger.lineTotal(orderId))) {
            voucherPayments.consumeHeld(orderId);
        } else {
            voucherPayments.releaseHeld(orderId);
        }
    }

    /** Gives the discount back without ever exceeding the line total (the discount may already be gone). */
    static BigDecimal restoredAmount(BigDecimal amountDue, BigDecimal discount, BigDecimal lineTotal) {
        BigDecimal restored = amountDue.add(discount);
        if (restored.compareTo(lineTotal) > 0) return amountDue.max(lineTotal);
        return restored;
    }

    static boolean discountStillApplied(BigDecimal collected, BigDecimal discount, BigDecimal lineTotal) {
        return collected.add(discount).compareTo(lineTotal) <= 0;
    }

    private BigDecimal heldDiscount(long voucherId) {
        return vouchers.findById(voucherId).map(Voucher::getDiscountSnapshot).orElse(BigDecimal.ZERO);
    }

    private static void requireAccess(Actor actor, Long branchId, OrderRow order) {
        if (actor == null) throw new AccessDeniedException("Bạn cần đăng nhập.");
        if (branchId == null) {
            if (!"customer".equals(actor.role()) || order.customerAccountId() == null
                    || order.customerAccountId() != actor.accountId()) {
                throw ContractException.notFound();
            }
            return;
        }
        boolean operator = "admin".equals(actor.role())
                || ("staff".equals(actor.role()) && branchId.equals(actor.staffBranchId()));
        if (!operator) throw new AccessDeniedException("Không có quyền thao tác ở chi nhánh này.");
        if (order.branchId() != branchId) throw ContractException.notFound();
    }
}
