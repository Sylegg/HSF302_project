package vn.edu.hsf302.pickleball.service.payment;

import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentAttemptRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStartView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStatusView;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.VenueCollectionRequest;
import vn.edu.hsf302.pickleball.entity.payment.PaymentChannel;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.OrderRow;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.order.OrderPaymentPort;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;

/** UC-025 start and status, UC-026 collection at the venue. */
@Service
public class PaymentCollectionService {
    /** DEC-024: an online payment hold lasts at most 15 minutes. */
    static final Duration ONLINE_WINDOW = Duration.ofMinutes(15);
    private static final int REFERENCE_MAX = 200;
    private static final int EVIDENCE_MAX = 500;

    private final PaymentLedgerStore ledger;
    private final BookingService bookings;
    private final OrderPaymentPort orderPayments;
    private final PaymentSettlement settlement;
    private final PaymentGateway gateway;
    private final String referencePrefix;
    private final EntityManager entityManager;

    public PaymentCollectionService(PaymentLedgerStore ledger, BookingService bookings, OrderPaymentPort orderPayments,
                                    PaymentSettlement settlement, PaymentGateway gateway,
                                    @Value("${vnpay.txn-prefix:${VNPAY_TXN_PREFIX:HSF}}") String referencePrefix,
                                    EntityManager entityManager) {
        this.ledger = ledger;
        this.bookings = bookings;
        this.orderPayments = orderPayments;
        this.settlement = settlement;
        this.gateway = gateway;
        this.referencePrefix = referencePrefix;
        this.entityManager = entityManager;
    }

    public record Started(PaymentStartView view, boolean created) {}

    // ------------------------------------------------------------------ UC-025

    /**
     * Opens (or returns) the online attempt identified by requestReference. The gateway URL is built from stored
     * data only; no network call happens inside the transaction.
     */
    @Transactional
    public Started startOnline(Actor actor, long orderId, PaymentAttemptRequest request, String clientIp) {
        if (actor == null || !"customer".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Customer thanh toán online cho Order của mình.");
        }
        if (!gateway.enabled()) throw ContractException.temporarilyUnavailable();
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu thanh toán.");
        String bankCode = sandboxCard(request.bankCode());
        String reference = reference(request.requestReference());
        OrderRow order = ledger.findOrder(orderId).orElseThrow(ContractException::notFound);
        if (!Objects.equals(order.customerAccountId(), actor.accountId())) throw ContractException.notFound();

        var locked = order.principal() ? bookings.lock(order.bookingId(), List.of()) : null;
        order = ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);
        var hold = locked == null ? null : ledger.holdState(order.bookingId(), locked.decision().nowUtc());

        var previous = ledger.findAttempt(orderId, reference);
        if (previous.isPresent()) {
            AttemptRow attempt = previous.get();
            if (!PaymentChannel.ONLINE.code().equals(attempt.channel())) throw ContractException.idempotencyConflict();
            return new Started(startView(attempt, order, hold, clientIp, bankCode), false);
        }

        if (!order.awaitingCollection() || ledger.collectionOf(orderId).isPresent()) {
            throw ContractException.stateConflict("Order không ở trạng thái chờ thu.");
        }
        if (hold != null) {
            if (!"online".equals(hold.collectionMode())) {
                throw ContractException.stateConflict("Booking này thanh toán tại sân.");
            }
            if (!hold.onlineHoldValid()) {
                throw ContractException.conflict("HOLD_EXPIRED", "Đã hết thời gian giữ sân. Vui lòng đặt lại.");
            }
        }
        orderPayments.getPayableSnapshot(orderId);
        if (!"VND".equals(order.currency()) || order.amountDue().signum() <= 0) {
            throw ContractException.validation("Order không có số tiền VND hợp lệ để thanh toán online.");
        }
        if (order.amountDue().stripTrailingZeros().scale() > 2) {
            throw ContractException.validation("Số tiền phải trả không hợp lệ cho cổng thanh toán.");
        }
        if (ledger.hasLivePendingOnlineAttempt(orderId, ledger.nowUtc().minus(ONLINE_WINDOW))) {
            throw ContractException.stateConflict("Order đang có giao dịch online chưa kết thúc. Vui lòng dùng lại liên kết cũ hoặc chờ hết hạn.");
        }
        long attemptId = ledger.insertAttempt(orderId, PaymentChannel.ONLINE.code(), order.amountDue(), reference, "pending");
        ledger.setProviderReference(attemptId, referencePrefix + attemptId);
        AttemptRow attempt = ledger.findAttemptById(attemptId).orElseThrow();
        return new Started(startView(attempt, order, hold, clientIp, bankCode), true);
    }

    @Transactional(readOnly = true)
    public PaymentStatusView readStatus(Actor actor, Long branchId, long orderId) {
        OrderRow order = ledger.findOrder(orderId).orElseThrow(ContractException::notFound);
        requireAccess(actor, branchId, order);
        String attemptStatus = ledger.latestAttempt(orderId).map(AttemptRow::status).orElse(null);
        String bookingStatus = null;
        Instant holdExpiresAt = null;
        if (order.bookingId() != null) {
            bookingStatus = ledger.bookingStatus(order.bookingId()).orElse(null);
            if ("held".equals(bookingStatus)) {
                holdExpiresAt = ledger.holdState(order.bookingId(), ledger.nowUtc()).holdExpiresAt();
            }
        }
        return new PaymentStatusView(Long.toString(orderId), order.orderStatus(),
                ledger.collectionOf(orderId).isPresent() ? "collected" : "uncollected", attemptStatus, bookingStatus,
                holdExpiresAt);
    }

    // ------------------------------------------------------------------ UC-026

    /**
     * Cash or verified bank transfer recorded by Staff/Admin. Same requestReference with the same content returns
     * the stored result; with different content it is an idempotency conflict. A mismatching amount keeps its
     * evidence in reconciliation and does not credit the Order.
     */
    @Transactional
    public PaymentStatusView recordVenueCollection(Actor actor, long branchId, long orderId, VenueCollectionRequest request) {
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung khoản thu.");
        String reference = reference(request.requestReference());
        PaymentChannel channel = venueChannel(request.channel());
        BigDecimal amount = amount(request.observedAmount());
        String currency = currency(request.currency());
        String evidence = evidence(request.evidenceRef(), channel == PaymentChannel.BANK_TRANSFER);

        OrderRow order = ledger.findOrder(orderId).orElseThrow(ContractException::notFound);
        requireAccess(actor, branchId, order);
        var locked = order.principal() ? bookings.lock(order.bookingId(), List.of()) : null;
        order = ledger.lockOrder(orderId).orElseThrow(ContractException::notFound);

        var previous = ledger.findAttempt(orderId, reference);
        if (previous.isPresent()) {
            AttemptRow attempt = previous.get();
            var receipt = ledger.receiptOfAttempt(attempt.attemptId()).orElse(null);
            boolean same = attempt.channel().equals(channel.code()) && receipt != null
                    && receipt.amountObserved() != null && receipt.amountObserved().compareTo(amount) == 0
                    && receipt.currency().equals(currency) && Objects.equals(receipt.evidenceReference(), evidence);
            if (!same) throw ContractException.idempotencyConflict();
            return readStatus(actor, branchId, orderId);
        }

        if (ledger.collectionOf(orderId).isPresent()) {
            throw ContractException.stateConflict("Order đã có khoản thu hợp lệ.");
        }
        if (!order.awaitingCollection()) throw ContractException.stateConflict("Order không ở trạng thái chờ thu.");
        if (locked != null) {
            String status = locked.booking().getStatus().code();
            if (!"confirmed".equals(status) && !"checked_in".equals(status)) {
                throw ContractException.stateConflict("Chỉ thu tại quầy cho Booking đã xác nhận (Booking online thanh toán qua cổng).");
            }
        }
        orderPayments.getPayableSnapshot(orderId);

        boolean matches = amount.compareTo(order.amountDue()) == 0 && currency.equals(order.currency());
        long attemptId = ledger.insertAttempt(orderId, channel.code(), amount, reference,
                matches ? "succeeded" : "reconciliation");
        long receiptId = ledger.insertReceipt(attemptId, orderId, null, null, amount, currency,
                matches ? "verified" : "unverified", matches ? "not_required" : "pending", evidence, null);
        if (matches) {
            settlement.credit(order, receiptId, actor.accountId(),
                    channel == PaymentChannel.CASH ? "Thu tiền mặt tại quầy" : "Thu chuyển khoản tại quầy", locked);
            entityManager.flush();
        }
        return readStatus(actor, branchId, orderId);
    }

    // ------------------------------------------------------------------ helpers

    private PaymentStartView startView(AttemptRow attempt, OrderRow order, PaymentLedgerStore.HoldState hold,
                                       String clientIp, String bankCode) {
        String redirect = null;
        if ("pending".equals(attempt.status()) && attempt.providerReference() != null) {
            Instant expires = attempt.requestedAt().plus(ONLINE_WINDOW);
            if (hold != null && hold.holdExpiresAt() != null && hold.holdExpiresAt().isBefore(expires)) {
                expires = hold.holdExpiresAt();
            }
            redirect = gateway.start(new AttemptDescriptor(attempt.attemptId(), order.orderId(),
                    attempt.providerReference(), attempt.requestedAmount(), order.currency(), attempt.requestedAt(),
                    expires, clientIp), bankCode);
        }
        return new PaymentStartView(Long.toString(attempt.attemptId()), Long.toString(order.orderId()),
                attempt.status(), redirect);
    }

    private static void requireAccess(Actor actor, Long branchId, OrderRow order) {
        if (actor == null) throw new AccessDeniedException("Bạn cần đăng nhập.");
        if (branchId == null) {
            if (!"customer".equals(actor.role()) || !Objects.equals(order.customerAccountId(), actor.accountId())) {
                throw ContractException.notFound();
            }
            return;
        }
        boolean operator = "admin".equals(actor.role())
                || ("staff".equals(actor.role()) && branchId.equals(actor.staffBranchId()));
        if (!operator) throw new AccessDeniedException("Không có quyền thao tác ở chi nhánh này.");
        if (order.branchId() != branchId) throw ContractException.notFound();
    }

    /** VNPay sandbox card methods. NCB opens the domestic test card; INTCARD opens international test cards. */
    static String sandboxCard(String value) {
        if (value == null || value.isBlank()) return null;
        String code = value.strip();
        return switch (code) {
            case "NCB", "VNBANK", "INTCARD" -> code;
            default -> throw ContractException.validation(
                    "Chỉ dùng thẻ sandbox VNPay: NCB (ATM nội địa), VNBANK hoặc INTCARD (thẻ quốc tế).");
        };
    }

    static String reference(String value) {
        if (value == null || value.isBlank() || value.length() > REFERENCE_MAX) {
            throw ContractException.invalidRequest("requestReference bắt buộc và tối đa 200 ký tự.");
        }
        if (value.startsWith(CollectionLedgerAdapter.RESERVED_PREFIX)) {
            throw ContractException.invalidRequest("requestReference không được bắt đầu bằng \"booking:\".");
        }
        return value;
    }

    static PaymentChannel venueChannel(String value) {
        if ("cash".equals(value)) return PaymentChannel.CASH;
        if ("bank_transfer".equals(value)) return PaymentChannel.BANK_TRANSFER;
        throw ContractException.validation("Kênh thu tại quầy phải là cash hoặc bank_transfer.");
    }

    static BigDecimal amount(String value) {
        if (value == null || !value.matches("[0-9]{1,15}(\\.[0-9]{1,4})?")) {
            throw ContractException.validation("Số tiền phải là chuỗi thập phân không âm theo DECIMAL(19,4).");
        }
        BigDecimal amount = new BigDecimal(value);
        if (amount.signum() <= 0) throw ContractException.validation("Số tiền thu phải lớn hơn 0.");
        return amount;
    }

    static String currency(String value) {
        if (value == null || !value.matches("[A-Z]{3}")) {
            throw ContractException.validation("Đơn vị tiền phải là mã ISO 4217 gồm 3 chữ in hoa.");
        }
        return value;
    }

    static String evidence(String value, boolean required) {
        if (value == null || value.isBlank()) {
            if (required) throw ContractException.validation("Chuyển khoản phải có căn cứ xác minh (evidenceRef).");
            return null;
        }
        if (value.length() > EVIDENCE_MAX) throw ContractException.validation("evidenceRef tối đa 500 ký tự.");
        return value.strip();
    }
}
