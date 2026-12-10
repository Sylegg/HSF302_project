package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.BookingRequestPayload;

class BookingFingerprintTest {
    private static final Instant START = Instant.parse("2026-12-20T08:00:00Z");
    private static final Instant END = Instant.parse("2026-12-20T09:00:00Z");

    @Test
    void equalCommandsHaveSameFingerprintAndChangingQuantityChangesIt() {
        var original = new BookingRequestPayload(1L, 2L, 1, START, END, "at_venue",
                7L, null, null, null);
        var same = new BookingRequestPayload(1L, 2L, 1, START, END, "at_venue",
                7L, null, null, null);
        var changed = new BookingRequestPayload(1L, 2L, 2, START, END, "at_venue",
                7L, null, null, null);
        assertThat(original.fingerprint()).hasSize(32).containsExactly(same.fingerprint());
        assertThat(changed.fingerprint()).isNotEqualTo(original.fingerprint());
    }

    @Test
    void walkInContactAndRouteArePartOfTheRequest() {
        var original = new BookingRequestPayload(1L, 2L, 1, START, END, "at_venue",
                null, "Demo Guest", "+12025550111", null);
        var changedContact = new BookingRequestPayload(1L, 2L, 1, START, END, "at_venue",
                null, "Demo Guest", "+12025550112", null);
        var changedMode = new BookingRequestPayload(1L, 2L, 1, START, END, "online",
                null, "Demo Guest", "+12025550111", null);
        assertThat(original.fingerprint()).isNotEqualTo(changedContact.fingerprint());
        assertThat(original.fingerprint()).isNotEqualTo(changedMode.fingerprint());
    }
}
