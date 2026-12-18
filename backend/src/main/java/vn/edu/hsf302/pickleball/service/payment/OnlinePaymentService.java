package vn.edu.hsf302.pickleball.service.payment;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentApi.ReconciliationView;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore.AttemptRow;
import vn.edu.hsf302.pickleball.service.payment.PaymentSettlement.NoticeResult;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.AttemptDescriptor;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.Outcome;
import vn.edu.hsf302.pickleball.service.payment.gateway.PaymentGateway.VerifiedPaymentNotice;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayGateway;
import vn.edu.hsf302.pickleball.service.payment.gateway.ZaloPayReferences;

/** Callback intake, Admin recheck (UC-027) and the polling of pending attempts. Gateway calls stay outside transactions. */
@Service
public class OnlinePaymentService {
    /** An attempt the provider does not know after this long is treated as abandoned. */
    static final Duration ABANDONED_AFTER = Duration.ofMinutes(20);
    /** Newest attempts are polled first; older ones are left to reconciliation so a backlog cannot starve them. */
    static final Duration POLL_HORIZON = Duration.ofHours(24);
    private static final Logger LOG = LoggerFactory.getLogger(OnlinePaymentService.class);

    private final PaymentLedgerStore ledger;
    private final PaymentSettlement settlement;
    private final PaymentGateway gateway;
    private final ZaloPayGateway zaloPay;

    public OnlinePaymentService(PaymentLedgerStore ledger, PaymentSettlement settlement, PaymentGateway gateway,
                                ZaloPayGateway zaloPay) {
        this.ledger = ledger;
        this.settlement = settlement;
        this.gateway = gateway;
        this.zaloPay = zaloPay;
    }

    public enum CallbackResult { APPLIED, DUPLICATE, RECONCILIATION_REQUIRED, FAILED_RECORDED, INVALID_SIGNATURE,
        UNKNOWN_PROVIDER, ATTEMPT_NOT_FOUND, AMOUNT_MISMATCH }

    public CallbackResult acceptCallback(String provider, Map<String, String> rawNotice) {
        if (!gateway.enabled() || !gateway.scope().equals(provider)) return CallbackResult.UNKNOWN_PROVIDER;
        VerifiedPaymentNotice notice = gateway.verify(rawNotice);
        if (notice == null) return CallbackResult.INVALID_SIGNATURE;
        var attempt = notice.attemptReference() == null ? null
                : ledger.findAttemptByProviderReference(notice.attemptReference()).orElse(null);
        if (attempt == null) {
            settlement.accept(notice);
            return CallbackResult.ATTEMPT_NOT_FOUND;
        }
        boolean amountMismatch = notice.outcome() == Outcome.SUCCEEDED && (notice.observedAmount() == null
                || notice.observedAmount().compareTo(attempt.requestedAmount()) != 0);
        NoticeResult result = settlement.accept(notice);
        if (amountMismatch) return CallbackResult.AMOUNT_MISMATCH;
        return switch (result) {
            case APPLIED -> CallbackResult.APPLIED;
            case DUPLICATE, IGNORED -> CallbackResult.DUPLICATE;
            case RECONCILIATION_REQUIRED -> CallbackResult.RECONCILIATION_REQUIRED;
            case FAILED_RECORDED -> CallbackResult.FAILED_RECORDED;
        };
    }

    /** Applies a notice whose signature was already checked by a provider adapter. */
    public NoticeResult applyVerified(VerifiedPaymentNotice notice) {
        return settlement.accept(notice);
    }

    public ReconciliationView recheck(Actor actor, long transactionId) {
        if (actor == null || !"admin".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Admin được đối soát.");
        }
        var receipt = ledger.findTransaction(transactionId).orElseThrow(ContractException::notFound);
        if (receipt.refund()) {
            throw ContractException.stateConflict("Vui lòng xử lý khoản hoàn tại trang Quản lý hoàn tiền.");
        }
        if (!"pending".equals(receipt.reconciliationStatus())) return settlement.view(receipt);
        if (receipt.providerScope() == null || receipt.attemptId() == null) {
            throw ContractException.stateConflict("Khoản thu tại quầy không có nguồn cổng thanh toán để kiểm tra lại.");
        }
        AttemptRow attempt = ledger.findAttemptById(receipt.attemptId()).orElseThrow(ContractException::notFound);
        if (!"online".equals(attempt.channel()) || attempt.providerReference() == null) {
            throw ContractException.stateConflict("Khoản thu này không có mã giao dịch cổng thanh toán để tra cứu.");
        }
        VerifiedPaymentNotice lookup;
        if (ZaloPayReferences.owns(attempt.providerReference()) || ZaloPayGateway.SCOPE.equals(receipt.providerScope())) {
            if (!zaloPay.enabled()) throw ContractException.temporarilyUnavailable();
            lookup = zaloPay.query(descriptor(attempt));
        } else {
            if (!gateway.enabled() || !gateway.scope().equals(receipt.providerScope())) {
                throw ContractException.temporarilyUnavailable();
            }
            lookup = gateway.query(descriptor(attempt));
        }
        return settlement.reconcile(transactionId, lookup);
    }

    /**
     * Asks the provider about this order's latest pending online attempt. A return to the browser does not reach
     * the delayed poll, and localhost usually never receives IPN, so a refresh can credit the order immediately.
     */
    public void syncPending(long orderId) {
        AttemptRow attempt = ledger.latestAttempt(orderId).orElse(null);
        if (attempt == null || !"online".equals(attempt.channel()) || !"pending".equals(attempt.status())) return;
        if (attempt.providerReference() == null) return;
        if (ZaloPayReferences.owns(attempt.providerReference())) {
            if (zaloPay.enabled()) applyZaloPay(attempt, ledger.nowUtc().toInstant(ZoneOffset.UTC));
            return;
        }
        if (!gateway.enabled()) return;
        try {
            VerifiedPaymentNotice lookup = gateway.query(descriptor(attempt));
            if (lookup.outcome() == Outcome.SUCCEEDED || lookup.outcome() == Outcome.FAILED) {
                var result = settlement.accept(lookup);
                LOG.info("Attempt {} synced on read: {}", attempt.providerReference(), result);
            }
        } catch (RuntimeException error) {
            LOG.warn("Could not sync attempt {}: {}", attempt.providerReference(), error.getMessage());
        }
    }

    /** Looks up pending attempts at the provider so payments complete even when the callback cannot reach us. */
    public void pollPending(Duration minimumAge, int batch) {
        if (!gateway.enabled() && !zaloPay.enabled()) return;
        LocalDateTime now = ledger.nowUtc();
        Instant nowInstant = now.toInstant(ZoneOffset.UTC);
        for (AttemptRow attempt : ledger.pendingOnlineAttempts(now.minus(POLL_HORIZON), now.minus(minimumAge), batch)) {
            if (ZaloPayReferences.owns(attempt.providerReference())) {
                if (zaloPay.enabled()) applyZaloPay(attempt, nowInstant);
                continue;
            }
            if (!gateway.enabled()) continue;
            try {
                VerifiedPaymentNotice lookup = gateway.query(descriptor(attempt));
                switch (lookup.outcome()) {
                    case SUCCEEDED, FAILED -> {
                        var result = settlement.accept(lookup);
                        LOG.info("Attempt {} polled: {}", attempt.providerReference(), result);
                    }
                    case NOT_FOUND -> {
                        if (attempt.requestedAt().plus(ABANDONED_AFTER).isBefore(nowInstant)) {
                            settlement.accept(new VerifiedPaymentNotice(gateway.scope(), attempt.providerReference(),
                                    null, Outcome.FAILED, null, null, null, lookup.evidenceRef()));
                            LOG.info("Attempt {} abandoned at the provider; marked failed", attempt.providerReference());
                        }
                    }
                    case UNKNOWN -> { }
                }
            } catch (RuntimeException error) {
                LOG.warn("Could not poll attempt {}: {}", attempt.providerReference(), error.getMessage());
            }
        }
    }

    private void applyZaloPay(AttemptRow attempt, Instant nowInstant) {
        try {
            VerifiedPaymentNotice lookup = zaloPay.query(descriptor(attempt));
            switch (lookup.outcome()) {
                case SUCCEEDED, FAILED -> {
                    var result = settlement.accept(lookup);
                    LOG.info("ZaloPay attempt {} looked up: {}", attempt.providerReference(), result);
                }
                case NOT_FOUND -> {
                    if (attempt.requestedAt().plus(ABANDONED_AFTER).isBefore(nowInstant)) {
                        settlement.accept(new VerifiedPaymentNotice(ZaloPayGateway.SCOPE, attempt.providerReference(),
                                null, Outcome.FAILED, null, null, null, lookup.evidenceRef()));
                        LOG.info("ZaloPay attempt {} was still unknown and is marked failed", attempt.providerReference());
                    }
                }
                case UNKNOWN -> { }
            }
        } catch (RuntimeException error) {
            LOG.warn("Could not look up ZaloPay attempt {}: {}", attempt.providerReference(), error.getMessage());
        }
    }

    private static AttemptDescriptor descriptor(AttemptRow attempt) {
        return new AttemptDescriptor(attempt.attemptId(), attempt.orderId(), attempt.providerReference(),
                attempt.requestedAmount(), "VND", attempt.requestedAt(), attempt.requestedAt(), null);
    }
}
