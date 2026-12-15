package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;

class PricingTest {
    private final VenueSlot slot = new VenueSlot(
            LocalDateTime.parse("2030-01-02T08:00"), LocalDateTime.parse("2030-01-02T09:00"));

    @Test
    void roundsEveryBlockBeforeAddingAndPreservesTheRule() {
        var quote = vn.edu.hsf302.pickleball.service.PricingServiceImpl.calculate(slot, 3, List.of(
                new vn.edu.hsf302.pickleball.service.PricingServiceImpl.Rule(1, slot.start().toLocalTime(), slot.start().toLocalTime().plusMinutes(30),
                        new BigDecimal("10.5")),
                new vn.edu.hsf302.pickleball.service.PricingServiceImpl.Rule(2, slot.start().toLocalTime().plusMinutes(30), slot.end().toLocalTime(),
                        new BigDecimal("9.5"))));
        assertThat(quote.total()).isEqualByComparingTo("61");
        assertThat(quote.blocks()).extracting(Pricing.Block::ruleId).containsExactly(1L, 2L);
    }

    @Test
    void rejectsMissingOverlappingAndZeroPrices() {
        var rule = new PricingServiceImpl.Rule(1, slot.start().toLocalTime(), slot.end().toLocalTime(), BigDecimal.ONE);
        assertThatThrownBy(() -> PricingServiceImpl.calculate(slot, 1, List.of()))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PricingServiceImpl.calculate(slot, 1, List.of(rule, rule)))
                .isInstanceOf(ContractException.class);
        var zero = new PricingServiceImpl.Rule(2, rule.start(), rule.end(), BigDecimal.ZERO);
        assertThatThrownBy(() -> PricingServiceImpl.calculate(slot, 1, List.of(zero)))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void missingAndOverlappingPricesKeepTheirStatusCodeButHaveDifferentMessages() {
        var rule = new PricingServiceImpl.Rule(1, slot.start().toLocalTime(), slot.end().toLocalTime(), BigDecimal.ONE);
        assertThatThrownBy(() -> PricingServiceImpl.calculate(slot, 1, List.of()))
                .isInstanceOfSatisfying(ContractException.class, error -> {
                    assertThat(error.code()).isEqualTo("STATE_CONFLICT");
                    assertThat(error.getMessage()).contains("Chưa có biểu giá");
                });
        assertThatThrownBy(() -> PricingServiceImpl.calculate(slot, 1, List.of(rule, rule)))
                .isInstanceOfSatisfying(ContractException.class, error -> {
                    assertThat(error.code()).isEqualTo("STATE_CONFLICT");
                    assertThat(error.getMessage()).contains("nhiều biểu giá");
                });
    }
}
