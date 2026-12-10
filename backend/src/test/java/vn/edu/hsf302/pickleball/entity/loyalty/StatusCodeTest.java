package vn.edu.hsf302.pickleball.entity.loyalty;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.entity.payment.AttemptStatus;
import vn.edu.hsf302.pickleball.entity.payment.FlowKind;
import vn.edu.hsf302.pickleball.entity.payment.PaymentChannel;
import vn.edu.hsf302.pickleball.entity.payment.ReconciliationStatus;
import vn.edu.hsf302.pickleball.entity.payment.VerificationStatus;

/** The CHECK constraints of the Payment and Loyalty tables accept lowercase codes only. */
class StatusCodeTest {
    @Test
    void convertersWriteTheLowercaseCodesAcceptedByCheckConstraints() {
        assertThat(new PointKind.Converter().convertToDatabaseColumn(PointKind.REFUND_ADJUSTMENT)).isEqualTo("refund_adjustment");
        assertThat(new OfferStatus.Converter().convertToDatabaseColumn(OfferStatus.ACTIVE)).isEqualTo("active");
        assertThat(new UsageStatus.Converter().convertToDatabaseColumn(UsageStatus.RESTORED)).isEqualTo("restored");
        assertThat(new AttemptStatus.Converter().convertToDatabaseColumn(AttemptStatus.RECONCILIATION)).isEqualTo("reconciliation");
        assertThat(new FlowKind.Converter().convertToDatabaseColumn(FlowKind.RECEIPT)).isEqualTo("receipt");
        assertThat(new PaymentChannel.Converter().convertToDatabaseColumn(PaymentChannel.BANK_TRANSFER)).isEqualTo("bank_transfer");
        assertThat(new ReconciliationStatus.Converter().convertToDatabaseColumn(ReconciliationStatus.NOT_REQUIRED)).isEqualTo("not_required");
        assertThat(new VerificationStatus.Converter().convertToDatabaseColumn(VerificationStatus.UNVERIFIED)).isEqualTo("unverified");
        assertThat(new UsageStatus.Converter().convertToEntityAttribute("held")).isEqualTo(UsageStatus.HELD);
    }

    @Test
    void voucherUsageFollowsItsLifecycle() {
        var now = Instant.parse("2026-12-10T05:00:00Z");
        var usage = new VoucherUsage(1L, 2L, now);
        assertThatThrownBy(() -> usage.restore(9L, now)).isInstanceOf(IllegalStateException.class);
        usage.consume(now);
        assertThatThrownBy(() -> usage.release(now)).isInstanceOf(IllegalStateException.class);
        usage.restore(9L, now);
        assertThat(usage.getStatus()).isEqualTo(UsageStatus.RESTORED);
        assertThat(UsageStatus.RESTORED.effective()).isFalse();
        assertThatThrownBy(() -> PointTransaction.redemption(1L, 0, now)).isInstanceOf(IllegalArgumentException.class);
    }
}
