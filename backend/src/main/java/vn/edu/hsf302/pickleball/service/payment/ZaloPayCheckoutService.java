package vn.edu.hsf302.pickleball.service.payment;

import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentAttemptRequest;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PaymentStartView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;

/**
 * Opens a ZaloPay order outside the database transaction. The attempt and an unverified receipt are stored before
 * {@code order_url} is returned; {@link PaymentSettlement} promotes that receipt when ZaloPay confirms the money.
 */
@Service
public class ZaloPayCheckoutService {
    private final PaymentCollectionService collections;
    private final ZaloPayGateway gateway;
    private final ConcurrentHashMap<String, String> orderUrls = new ConcurrentHashMap<>();

    public ZaloPayCheckoutService(PaymentCollectionService collections, ZaloPayGateway gateway) {
        this.collections = collections;
        this.gateway = gateway;
    }

    public PaymentCollectionService.Started start(Actor actor, long orderId, PaymentAttemptRequest request) {
        if (!gateway.enabled()) throw ContractException.temporarilyUnavailable();
        var reserved = collections.reserveZaloPayAttempt(actor, orderId, request);
        AttemptRow attempt = reserved.attempt();
        if (!"pending".equals(attempt.status()) || attempt.providerReference() == null) {
            return new PaymentCollectionService.Started(view(attempt, null), false);
        }
        String cached = orderUrls.get(attempt.providerReference());
        if (cached != null) {
            collections.ensureZaloPayHold(attempt);
            return new PaymentCollectionService.Started(view(attempt, cached), reserved.created());
        }
        var created = gateway.createOrder(descriptor(attempt), "user_" + actor.accountId());
        if (!created.accepted()) {
            if (created.transportError()) throw ContractException.temporarilyUnavailable();
            if (created.subReturnCode() == -68) {
                throw ContractException.stateConflict(
                        "Đơn ZaloPay đã tồn tại nhưng link thanh toán không còn trong phiên này. Hãy đợi hết 15 phút rồi tạo lại.");
            }
            String detail = created.message() == null || created.message().isBlank()
                    ? "ZaloPay chưa tạo được đơn hàng." : created.message().strip();
            if (detail.length() > 200) detail = detail.substring(0, 200);
            throw ContractException.conflict("ZALOPAY_CREATE_FAILED", detail);
        }
        orderUrls.put(attempt.providerReference(), created.orderUrl());
        collections.ensureZaloPayHold(attempt);
        return new PaymentCollectionService.Started(view(attempt, created.orderUrl()), reserved.created());
    }

    private static PaymentStartView view(AttemptRow attempt, String orderUrl) {
        return new PaymentStartView(Long.toString(attempt.attemptId()), Long.toString(attempt.orderId()),
                attempt.status(), orderUrl);
    }

    private static AttemptDescriptor descriptor(AttemptRow attempt) {
        return new AttemptDescriptor(attempt.attemptId(), attempt.orderId(), attempt.providerReference(),
                attempt.requestedAmount(), "VND", attempt.requestedAt(), attempt.requestedAt(), null);
    }
}
