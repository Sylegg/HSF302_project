package vn.edu.hsf302.pickleball.service.loyalty;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.RedeemRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferRequest;
import vn.edu.hsf302.pickleball.entity.loyalty.OfferStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.PointKind;
import vn.edu.hsf302.pickleball.entity.loyalty.PointTransaction;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.Voucher;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherOffer;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.repository.loyalty.PointTransactionRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherOfferRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherUsageRepository;
import vn.edu.hsf302.pickleball.service.loyalty.impl.LoyaltyServiceImpl;

class LoyaltyServiceTest {
    private static final Instant NOW = Instant.parse("2026-12-10T05:00:00.000Z");
    private static final String REQUEST_ID = "3f1c2a9e-8d4b-4f6a-9c2e-1b7d5e0a4c11";

    private final VoucherOfferRepository offers = mock(VoucherOfferRepository.class);
    private final PointTransactionRepository points = mock(PointTransactionRepository.class);
    private final VoucherRepository vouchers = mock(VoucherRepository.class);
    private final VoucherUsageRepository usages = mock(VoucherUsageRepository.class);
    private final LoyaltyStore store = mock(LoyaltyStore.class);
    private final LoyaltyService service = new LoyaltyServiceImpl(offers, points, vouchers, usages, store);

    private final Actor customer = new Actor(7L, "customer", null);
    private final Actor admin = new Actor(1L, "admin", null);

    @Test
    void redemptionSpendsPointsAndIssuesThirtyDayVoucherFromOfferSnapshot() {
        when(store.lockActiveCustomer(7L)).thenReturn(true);
        when(store.nowUtc()).thenReturn(NOW);
        when(vouchers.findByCustomerAccountIdAndRedemptionRequestId(7L, REQUEST_ID)).thenReturn(Optional.empty());
        when(offers.findById(3L)).thenReturn(Optional.of(offer(3L, 50, "20000.0000", true)));
        when(points.sumBalance(7L)).thenReturn(60L);
        when(points.save(any(PointTransaction.class))).thenAnswer(call -> withId(call.getArgument(0), 11L));
        when(vouchers.save(any(Voucher.class))).thenAnswer(call -> withId(call.getArgument(0), 21L));

        var result = service.redeem(customer, new RedeemRequest(REQUEST_ID, "3"));

        assertThat(result.created()).isTrue();
        assertThat(result.voucher().voucherId()).isEqualTo("21");
        assertThat(result.voucher().discountAmount()).isEqualTo("20000.0000");
        assertThat(result.voucher().expiresAt()).isEqualTo(NOW.plus(Duration.ofDays(30)));
        assertThat(result.voucher().status()).isEqualTo("available");
        verify(points).save(org.mockito.ArgumentMatchers.argThat(entry ->
                entry.getKind() == PointKind.REDEMPTION && entry.getPointDelta() == -50
                        && entry.getCustomerAccountId() == 7L && entry.getSourceOrderId() == null));
        verify(vouchers).save(org.mockito.ArgumentMatchers.argThat(voucher ->
                voucher.getRedemptionPointTransactionId() == 11L
                        && voucher.getRedemptionRequestId().equals(UUID.fromString(REQUEST_ID))));
    }

    @Test
    void retryWithSameRequestReturnsStoredVoucherBeforeCheckingBalanceOrOffer() {
        var stored = withId(new Voucher(7L, 3L, 11L, UUID.fromString(REQUEST_ID), NOW.minus(Duration.ofDays(1)),
                NOW.plus(Duration.ofDays(29)), new BigDecimal("20000.0000")), 21L);
        when(store.lockActiveCustomer(7L)).thenReturn(true);
        when(store.nowUtc()).thenReturn(NOW);
        when(vouchers.findByCustomerAccountIdAndRedemptionRequestId(7L, REQUEST_ID)).thenReturn(Optional.of(stored));
        var used = new VoucherUsage(21L, 90L, NOW);
        used.consume(NOW);
        when(usages.findByVoucherIdInAndStatusIn(any(), any())).thenReturn(List.of(used));

        var result = service.redeem(customer, new RedeemRequest(REQUEST_ID, "3"));

        assertThat(result.created()).isFalse();
        assertThat(result.voucher().status()).isEqualTo("used");
        verifyNoInteractions(offers);
        verify(points, never()).sumBalance(7L);
        verify(points, never()).save(any());
    }

    @Test
    void sameRequestIdForAnotherOfferIsAnIdempotencyConflict() {
        var stored = withId(new Voucher(7L, 3L, 11L, UUID.fromString(REQUEST_ID), NOW,
                NOW.plus(Duration.ofDays(30)), BigDecimal.ONE), 21L);
        when(store.lockActiveCustomer(7L)).thenReturn(true);
        when(vouchers.findByCustomerAccountIdAndRedemptionRequestId(7L, REQUEST_ID)).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest(REQUEST_ID, "4")))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("IDEMPOTENCY_CONFLICT");
        verify(points, never()).save(any());
    }

    @Test
    void insufficientBalanceOrInactiveOfferDoesNotSpendPoints() {
        when(store.lockActiveCustomer(7L)).thenReturn(true);
        when(vouchers.findByCustomerAccountIdAndRedemptionRequestId(7L, REQUEST_ID)).thenReturn(Optional.empty());
        when(offers.findById(3L)).thenReturn(Optional.of(offer(3L, 50, "20000", true)));
        when(offers.findById(4L)).thenReturn(Optional.of(offer(4L, 10, "5000", false)));
        when(points.sumBalance(7L)).thenReturn(49L);

        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest(REQUEST_ID, "3")))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("VALIDATION_FAILED");
        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest(REQUEST_ID, "4")))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("VALIDATION_FAILED");
        verify(points, never()).save(any());
        verify(vouchers, never()).save(any());
    }

    @Test
    void malformedRequestIsRejectedBeforeAnyLock() {
        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest("not-a-uuid", "3")))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("INVALID_REQUEST");
        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest(REQUEST_ID, "0")))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("INVALID_REQUEST");
        verifyNoInteractions(store, vouchers, offers, points);
    }

    @Test
    void onlyCustomersRedeemAndOnlyAdminsManageOffers() {
        var request = new VoucherOfferRequest("Giảm 20k", 50, "20000", "100000", true);
        assertThatThrownBy(() -> service.redeem(admin, new RedeemRequest(REQUEST_ID, "3")))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.saveOffer(customer, null, request))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.saveOffer(new Actor(2L, "staff", 5L), null, request))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(store, offers, points, vouchers);
    }

    @Test
    void lockedOrInactiveCustomerCannotRedeem() {
        when(store.lockActiveCustomer(7L)).thenReturn(false);
        assertThatThrownBy(() -> service.redeem(customer, new RedeemRequest(REQUEST_ID, "3")))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(vouchers, offers, points);
    }

    @Test
    void offerValidationRejectsInvalidValuesAndUpdateKeepsIssuedVouchersUntouched() {
        assertThatThrownBy(() -> service.saveOffer(admin, null, new VoucherOfferRequest(" ", 50, "1", "0", true)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.saveOffer(admin, null, new VoucherOfferRequest("A", 0, "1", "0", true)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.saveOffer(admin, null, new VoucherOfferRequest("A", 5, "-1", "0", true)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> service.saveOffer(admin, null, new VoucherOfferRequest("A", 5, "1", "0", null)))
                .isInstanceOf(ContractException.class);

        var existing = offer(3L, 50, "20000", true);
        when(offers.findById(3L)).thenReturn(Optional.of(existing));
        var updated = service.saveOffer(admin, 3L, new VoucherOfferRequest("  Giảm 30k ", 80, "30000", "150000", false));

        assertThat(updated.title()).isEqualTo("Giảm 30k");
        assertThat(updated.pointsCost()).isEqualTo(80);
        assertThat(updated.active()).isFalse();
        assertThat(existing.getStatus()).isEqualTo(OfferStatus.INACTIVE);
        verifyNoInteractions(vouchers);
    }

    @Test
    void readLoyaltyDerivesVoucherStatusFromExpiryAndEffectiveUsage() {
        when(store.nowUtc()).thenReturn(NOW);
        when(points.sumBalance(7L)).thenReturn(35L);
        when(points.findByCustomerAccountIdOrderByRecordedAtDescIdDesc(7L))
                .thenReturn(List.of(withId(PointTransaction.redemption(7L, 15, NOW), 11L)));
        var available = withId(voucher(NOW.plus(Duration.ofDays(5))), 1L);
        var held = withId(voucher(NOW.plus(Duration.ofDays(5))), 2L);
        var expired = withId(voucher(NOW), 3L);
        when(vouchers.findByCustomerAccountIdOrderByIssuedAtDescIdDesc(7L)).thenReturn(List.of(available, held, expired));
        when(usages.findByVoucherIdInAndStatusIn(List.of(1L, 2L, 3L), List.of(UsageStatus.HELD, UsageStatus.USED)))
                .thenReturn(List.of(new VoucherUsage(2L, 90L, NOW), new VoucherUsage(3L, 91L, NOW)));

        var view = service.readLoyalty(customer);

        assertThat(view.pointsBalance()).isEqualTo(35L);
        assertThat(view.ledger()).singleElement().satisfies(entry -> {
            assertThat(entry.kind()).isEqualTo("redemption");
            assertThat(entry.points()).isEqualTo(-15);
        });
        assertThat(view.vouchers()).extracting("status").containsExactly("available", "held", "expired");
    }

    private static VoucherOffer offer(long id, int points, String discount, boolean active) {
        return withId(new VoucherOffer("Ưu đãi " + id, points, new BigDecimal(discount), BigDecimal.ZERO, active), id);
    }

    private static Voucher voucher(Instant expiresAt) {
        return new Voucher(7L, 3L, 11L, UUID.randomUUID(), expiresAt.minus(Duration.ofDays(30)), expiresAt,
                new BigDecimal("20000.0000"));
    }

    private static <T> T withId(T entity, long id) {
        ReflectionTestUtils.setField(entity, "id", id);
        return entity;
    }
}
