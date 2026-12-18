package vn.edu.hsf302.pickleball.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import vn.edu.hsf302.pickleball.exception.ContractException;

class BookingValidationTest {
    private static final LocalDate DAY = LocalDate.parse("2030-01-02");

    private static HttpStatus statusOf(Runnable call) {
        try {
            call.run();
        } catch (ContractException ex) {
            return ex.status();
        }
        throw new AssertionError("expected ContractException");
    }

    @Test
    void acceptsHalfHourBoundariesOfAtLeastOneHour() {
        var slot = BookingValidation.playSlot(DAY, "18:00", "19:30");
        assertThat(slot.start()).isEqualTo(LocalDateTime.parse("2030-01-02T18:00"));
        assertThat(slot.end()).isEqualTo(LocalDateTime.parse("2030-01-02T19:30"));
    }

    @Test
    void rejectsBadSlots() {
        assertThat(statusOf(() -> BookingValidation.playSlot(DAY, "18:15", "19:15"))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(statusOf(() -> BookingValidation.playSlot(DAY, "18:00", "18:30"))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(statusOf(() -> BookingValidation.playSlot(DAY, "19:00", "18:00"))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(statusOf(() -> BookingValidation.playSlot(DAY, "7pm", "8pm"))).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(statusOf(() -> BookingValidation.playSlot(null, "18:00", "19:00"))).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void courtCountMustBeBetweenOneAndTwenty() {
        assertThat(BookingValidation.courtCount(20)).isEqualTo(20);
        assertThat(statusOf(() -> BookingValidation.courtCount(0))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(statusOf(() -> BookingValidation.courtCount(21))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(statusOf(() -> BookingValidation.courtCount(null))).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void requestIdMustBeACanonicalUuid() {
        assertThat(BookingValidation.requestId("3f1d7f0e-8c4b-4d55-9a7e-2b6c1e0f9a11")).hasToString("3f1d7f0e-8c4b-4d55-9a7e-2b6c1e0f9a11");
        assertThat(statusOf(() -> BookingValidation.requestId("not-a-uuid"))).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(statusOf(() -> BookingValidation.requestId(" "))).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void phoneRejectsNonDigitsInsteadOfSilentlyRewritingThem() {
        assertThat(BookingValidation.phone("0912345678")).isEqualTo("0912345678");
        for (String invalid : java.util.List.of("+84912345678", "0912-345-678", "0912 345678", "12345", "091234567a")) {
            assertThat(statusOf(() -> BookingValidation.phone(invalid))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }

    @Test
    void collectionModeDefaultsToOnline() {
        assertThat(BookingValidation.collectionMode(null)).isEqualTo("online");
        assertThat(BookingValidation.collectionMode("at_venue")).isEqualTo("at_venue");
        assertThat(statusOf(() -> BookingValidation.collectionMode("cash"))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
    }

    @Test
    void nameAndReasonAreTrimmed() {
        assertThat(BookingValidation.name("  Lê   Văn  A ")).isEqualTo("Lê Văn A");
        assertThat(BookingValidation.reason("   ")).isNull();
        assertThat(statusOf(() -> BookingValidation.reason("x".repeat(1001)))).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
    }
}
