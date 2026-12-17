package vn.edu.hsf302.pickleball.entity.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class BookingTest {
    private static final LocalDateTime START = LocalDateTime.parse("2030-01-02T11:00");

    private static Booking booking(BookingStatus status) {
        return new Booking(1, 1, SourceKind.ONLINE, CollectionMode.ONLINE, 1, START, START.plusHours(1), status);
    }

    @Test
    void timestampsRoundTripAsUtcWallClock() {
        var b = booking(BookingStatus.HELD);
        assertThat(b.getStartsAt()).isEqualTo(START);
        assertThat(b.getEndsAt()).isEqualTo(START.plusHours(1));
    }

    @Test
    void heldBookingConfirmsThenChecksInAndOut() {
        var b = booking(BookingStatus.HELD);
        b.confirm(START.minusDays(1));
        assertThat(b.getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(b.getConfirmedAt()).isEqualTo(START.minusDays(1));
        b.markCheckedIn(START);
        b.markCheckedOut(START.plusHours(1));
        assertThat(b.getStatus()).isEqualTo(BookingStatus.COMPLETED);
        assertThat(b.getCheckedOutAt()).isEqualTo(START.plusHours(1));
    }

    @ParameterizedTest
    @EnumSource(value = BookingStatus.class, names = {"CHECKED_IN", "COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED", "REJECTED"})
    void finishedOrStartedBookingsCannotBeCancelled(BookingStatus status) {
        var b = booking(status);
        assertThat(b.canCancel(START.minusDays(2))).isFalse();
        assertThatThrownBy(b::cancel).isInstanceOf(IllegalStateTransitionException.class);
    }

    @Test
    void cancelOnlyBeforeStart() {
        var b = booking(BookingStatus.CONFIRMED);
        assertThat(b.canCancel(START.minusMinutes(1))).isTrue();
        assertThat(b.canCancel(START)).isFalse();
    }

    @Test
    void fullRefundNeedsTwentyFourHoursNotice() {
        var b = booking(BookingStatus.CONFIRMED);
        assertThat(b.qualifiesForFullRefund(START.minusHours(24))).isTrue();
        assertThat(b.qualifiesForFullRefund(START.minusHours(24).plusSeconds(1))).isFalse();
    }

    @Test
    void rejectsPrematureArrivalAndCheckoutButAllowsEarlyDeparture() {
        var b=booking(BookingStatus.CONFIRMED);
        assertThatThrownBy(()->b.markCheckedIn(START.minusMinutes(16))).isInstanceOf(IllegalStateTransitionException.class);
        b.markCheckedIn(START.minusMinutes(15));
        assertThatThrownBy(()->b.markCheckedOut(START.minusMinutes(1))).isInstanceOf(IllegalStateTransitionException.class);
        b.markCheckedOut(START.plusMinutes(20));
        assertThat(b.getCheckedOutAt()).isEqualTo(START.plusMinutes(20));
    }

    @Test
    void checkInAllowsEarlyArrivalUntilTheNoShowDeadline() {
        var b = booking(BookingStatus.CONFIRMED);
        assertThat(b.isWithinCheckInWindow(START.minusHours(2))).isFalse();
        assertThat(b.isWithinCheckInWindow(START.minusMinutes(15).minusSeconds(1))).isFalse();
        assertThat(b.isWithinCheckInWindow(START.minusMinutes(15))).isTrue();
        assertThat(b.isWithinCheckInWindow(START.plusMinutes(15))).isTrue();
        assertThat(b.isWithinCheckInWindow(START.plusMinutes(16))).isFalse();
        assertThat(b.isPastNoShowDeadline(START.plusMinutes(15))).isFalse();
        assertThat(b.isPastNoShowDeadline(START.plusMinutes(16))).isTrue();
    }

    @Test
    void onlyHeldBookingsExpireAndOnlyConfirmedBecomeNoShow() {
        assertThatThrownBy(() -> booking(BookingStatus.CONFIRMED).expire()).isInstanceOf(IllegalStateTransitionException.class);
        assertThatThrownBy(() -> booking(BookingStatus.HELD).markNoShow()).isInstanceOf(IllegalStateTransitionException.class);
        var held = booking(BookingStatus.HELD);
        held.expire();
        assertThat(held.getStatus()).isEqualTo(BookingStatus.EXPIRED);
        var confirmed = booking(BookingStatus.CONFIRMED);
        confirmed.markNoShow();
        assertThat(confirmed.getStatus()).isEqualTo(BookingStatus.NO_SHOW);
    }

    @Test
    void rescheduleMovesTheIntervalWhileActive() {
        var b = booking(BookingStatus.CONFIRMED);
        b.reschedule(START.plusHours(2), START.plusHours(3));
        assertThat(b.getStartsAt()).isEqualTo(START.plusHours(2));
        var done = booking(BookingStatus.COMPLETED);
        assertThatThrownBy(() -> done.reschedule(START, START.plusHours(1))).isInstanceOf(IllegalStateTransitionException.class);
    }

    @Test
    void enumConvertersUseLowercaseDatabaseCodes() {
        var status = new BookingStatus.Converter();
        assertThat(status.convertToDatabaseColumn(BookingStatus.NO_SHOW)).isEqualTo("no_show");
        assertThat(status.convertToEntityAttribute("checked_in")).isEqualTo(BookingStatus.CHECKED_IN);
        assertThat(new CollectionMode.Converter().convertToEntityAttribute("at_venue")).isEqualTo(CollectionMode.AT_VENUE);
        assertThat(new OccurrenceStatus.Converter().convertToDatabaseColumn(OccurrenceStatus.SCHEDULED)).isEqualTo("scheduled");
        assertThat(new SeriesStatus.Converter().convertToEntityAttribute(null)).isNull();
    }
}
