package vn.edu.hsf302.pickleball.entity.booking;

/** Stored as the lowercase database code. */
public enum SeriesStatus {
    REQUESTED, CONFIRMED, CANCELLED, COMPLETED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static SeriesStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<SeriesStatus, String> {
        @Override public String convertToDatabaseColumn(SeriesStatus value) { return value == null ? null : value.code(); }
        @Override public SeriesStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
