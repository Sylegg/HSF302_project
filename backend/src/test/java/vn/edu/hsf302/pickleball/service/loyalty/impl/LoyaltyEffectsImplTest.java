package vn.edu.hsf302.pickleball.service.loyalty.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyLedgerStore;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyLedgerStore.AwardSource;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;

class LoyaltyEffectsImplTest {
    private final LoyaltyLedgerStore ledger = mock(LoyaltyLedgerStore.class);
    private final LoyaltyStore store = mock(LoyaltyStore.class);
    private final LoyaltyEffectsImpl effects = new LoyaltyEffectsImpl(ledger, store);

    @Test
    void onePointPerFullTenThousandDongRoundedDown() {
        assertThat(LoyaltyEffectsImpl.points(new BigDecimal("9999.9999"))).isZero();
        assertThat(LoyaltyEffectsImpl.points(new BigDecimal("10000"))).isEqualTo(1);
        assertThat(LoyaltyEffectsImpl.points(new BigDecimal("259000"))).isEqualTo(25);
        assertThat(LoyaltyEffectsImpl.points(BigDecimal.ZERO)).isZero();
        assertThat(LoyaltyEffectsImpl.points(null)).isZero();
    }

    @Test
    void deductionKeepsOnlyWhatTheRemainingNetPaidEarns() {
        assertThat(LoyaltyEffectsImpl.deduction(25, BigDecimal.ZERO)).isEqualTo(25);
        assertThat(LoyaltyEffectsImpl.deduction(25, new BigDecimal("129500"))).isEqualTo(13);
        assertThat(LoyaltyEffectsImpl.deduction(10, new BigDecimal("259000"))).isZero();
    }

    @Test
    void awardsCompletedCollectedOrderOnce() {
        when(ledger.awardSource(5)).thenReturn(Optional.of(source("completed", "259000", "0")));
        when(store.lockActiveCustomer(9)).thenReturn(true);
        when(ledger.awardExists(5)).thenReturn(false);

        var result = effects.awardIfEligible(5);

        assertThat(result.awarded()).isTrue();
        assertThat(result.points()).isEqualTo(25);
        verify(ledger).insertAward(9, 5, 25);
    }

    @Test
    void doesNotAwardTwiceOrBeforeCompletionOrWithoutCustomer() {
        when(store.lockActiveCustomer(9)).thenReturn(true);
        when(ledger.awardSource(5)).thenReturn(Optional.of(source("completed", "259000", "0")));
        when(ledger.awardExists(5)).thenReturn(true);
        assertThat(effects.awardIfEligible(5).awarded()).isFalse();

        when(ledger.awardSource(6)).thenReturn(Optional.of(source("collected", "259000", "0")));
        assertThat(effects.awardIfEligible(6).awarded()).isFalse();

        when(ledger.awardSource(7)).thenReturn(Optional.of(new AwardSource(7, null, "completed", "VND",
                new BigDecimal("259000"), BigDecimal.ZERO)));
        assertThat(effects.awardIfEligible(7).awarded()).isFalse();

        verify(ledger, never()).insertAward(anyLong(), anyLong(), anyInt());
    }

    @Test
    void refundAdjustmentIsCappedAtTheBalanceAndNeverNegative() {
        when(ledger.awardSource(5)).thenReturn(Optional.of(source("completed", "259000", "259000")));
        when(ledger.awardExists(5)).thenReturn(true);
        when(ledger.adjustmentExists(9, 77)).thenReturn(false);
        when(ledger.netAwarded(5)).thenReturn(25);
        when(ledger.balance(9)).thenReturn(10L);

        var result = effects.adjustForRefund(5, 77);

        assertThat(result.required()).isEqualTo(25);
        assertThat(result.deducted()).isEqualTo(10);
        assertThat(result.shortfall()).isEqualTo(15);
        verify(ledger).insertRefundAdjustment(9, 5, 77, 10);
    }

    @Test
    void refundAdjustmentIsSkippedWhenRepeatedOrWhenNothingWasAwarded() {
        when(ledger.awardSource(5)).thenReturn(Optional.of(source("completed", "259000", "259000")));
        when(ledger.awardExists(5)).thenReturn(true);
        when(ledger.adjustmentExists(9, 77)).thenReturn(true);
        assertThat(effects.adjustForRefund(5, 77).deducted()).isZero();

        when(ledger.awardExists(5)).thenReturn(false);
        assertThat(effects.adjustForRefund(5, 78).deducted()).isZero();

        when(ledger.awardExists(5)).thenReturn(true);
        when(ledger.adjustmentExists(9, 79)).thenReturn(false);
        when(ledger.netAwarded(5)).thenReturn(25);
        when(ledger.balance(9)).thenReturn(0L);
        var empty = effects.adjustForRefund(5, 79);
        assertThat(empty.required()).isEqualTo(25);
        assertThat(empty.deducted()).isZero();

        verify(ledger, never()).insertRefundAdjustment(anyLong(), anyLong(), anyLong(), anyInt());
    }

    private static AwardSource source(String status, String collected, String refunded) {
        return new AwardSource(5, 9L, status, "VND", new BigDecimal(collected), new BigDecimal(refunded));
    }
}
