package vn.edu.hsf302.pickleball.entity.booking;

/** Open-ended booking_history.event_kind values. */
public final class BookingEvents {
    private BookingEvents() {}

    public static final String CREATED = "created";
    public static final String HELD = "held";
    public static final String CONFIRMED = "confirmed";
    public static final String RESCHEDULED = "rescheduled";
    public static final String CANCELLED = "cancelled";
    public static final String EXPIRED = "expired";
    public static final String CHECKED_IN = "checked_in";
    public static final String COURT_USE_STARTED = "court_use_started";
    public static final String CHECKED_OUT = "checked_out";
    public static final String NO_SHOW = "no_show";
    public static final String COURT_REPLACED = "court_replaced";
    public static final String COLLECTED = "collected";
}
