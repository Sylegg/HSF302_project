package vn.edu.hsf302.pickleball.service.loyalty;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class VoucherApplicationServiceTest {
    private static final BigDecimal LINES = new BigDecimal("300000");
    private static final BigDecimal DISCOUNT = new BigDecimal("50000");

    @Test
    void releaseGivesTheDiscountBackWhenItIsStillApplied() {
        assertThat(VoucherApplicationService.restoredAmount(new BigDecimal("250000"), DISCOUNT, LINES))
                .isEqualByComparingTo("300000");
    }

    @Test
    void releaseNeverRaisesAmountDueAboveTheLineTotal() {
        assertThat(VoucherApplicationService.restoredAmount(LINES, DISCOUNT, LINES)).isEqualByComparingTo("300000");
        assertThat(VoucherApplicationService.restoredAmount(new BigDecimal("280000"), DISCOUNT, LINES))
                .isEqualByComparingTo("300000");
    }

    @Test
    void voucherIsUsedOnlyIfTheCollectedAmountStillIncludesTheDiscount() {
        assertThat(VoucherApplicationService.discountStillApplied(new BigDecimal("250000"), DISCOUNT, LINES)).isTrue();
        assertThat(VoucherApplicationService.discountStillApplied(LINES, DISCOUNT, LINES)).isFalse();
    }
}
