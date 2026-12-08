package vn.edu.hsf302.pickleball.venue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.shared.web.ContractException;

class PricingTest {
    private final VenueSlot slot = new VenueSlot(
            LocalDateTime.parse("2030-01-02T08:00"), LocalDateTime.parse("2030-01-02T09:00"));

    @Test
    void roundsEveryBlockBeforeAddingAndPreservesTheRule() {
        var quote = PricingEngine.calculate(slot, 3, List.of(
                new PricingEngine.Rule(1, slot.start().toLocalTime(), slot.start().toLocalTime().plusMinutes(30),
                        new BigDecimal("10.5")),
                new PricingEngine.Rule(2, slot.start().toLocalTime().plusMinutes(30), slot.end().toLocalTime(),
                        new BigDecimal("9.5"))));
        assertThat(quote.total()).isEqualByComparingTo("61");
        assertThat(quote.blocks()).extracting(Pricing.Block::ruleId).containsExactly(1L, 2L);
    }

    @Test
    void rejectsMissingOverlappingAndZeroPrices() {
        var rule = new PricingEngine.Rule(1, slot.start().toLocalTime(), slot.end().toLocalTime(), BigDecimal.ONE);
        assertThatThrownBy(() -> PricingEngine.calculate(slot, 1, List.of()))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> PricingEngine.calculate(slot, 1, List.of(rule, rule)))
                .isInstanceOf(ContractException.class);
        var zero = new PricingEngine.Rule(2, rule.start(), rule.end(), BigDecimal.ZERO);
        assertThatThrownBy(() -> PricingEngine.calculate(slot, 1, List.of(zero)))
                .isInstanceOf(ContractException.class);
    }
}
