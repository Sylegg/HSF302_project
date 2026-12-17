package vn.edu.hsf302.pickleball.entity.booking;

import java.time.Duration;

/**
 * Defaults chosen for the open questions of the Booking module.
 * <ul>
 *   <li>OQ-004: a recurring series covers at most 1 month.</li>
 *   <li>OQ-005: cancelling at least 24 hours before play qualifies for a full refund; later cancellations are
 *       accepted but not refunded.</li>
 *   <li>OQ-006: no-show after 15 minutes from the start; check-in opens 15 minutes early.</li>
 *   <li>An online hold lasts 15 minutes but never past the start of play.</li>
 *   <li>Recurring series are collected per Order at the venue (multi-session online payment is not offered).</li>
 * </ul>
 */
public final class BookingPolicy {
    private BookingPolicy() {}

    public static final int SLOT_MINUTES = 30;
    public static final int MIN_DURATION_MINUTES = 60;
    public static final int MAX_SERIES_MONTHS = 1;
    public static final Duration FULL_REFUND_NOTICE = Duration.ofHours(24);
    public static final Duration CHECK_IN_EARLY = Duration.ofMinutes(15);
    public static final Duration NO_SHOW_AFTER = Duration.ofMinutes(15);
    public static final Duration ONLINE_HOLD = Duration.ofMinutes(15);
    public static final int MAX_COURTS_PER_BOOKING = 20;
}
