package vn.edu.hsf302.pickleball.entity.booking;

/** Booking lifecycle. Stored as the lowercase code required by CK_booking_booking_status. */
public enum BookingStatus {
    REQUESTED, HELD, CONFIRMED, REJECTED, EXPIRED, CHECKED_IN, COMPLETED, NO_SHOW, CANCELLED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static BookingStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    /** Statuses that still occupy courts. */
    public boolean active() { return this == REQUESTED || this == HELD || this == CONFIRMED || this == CHECKED_IN; }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<BookingStatus, String> {
        @Override public String convertToDatabaseColumn(BookingStatus value) { return value == null ? null : value.code(); }
        @Override public BookingStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
