package vn.edu.hsf302.pickleball.entity.booking;

/** Stored as the lowercase database code. */
public enum CollectionMode {
    ONLINE, AT_VENUE;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static CollectionMode of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<CollectionMode, String> {
        @Override public String convertToDatabaseColumn(CollectionMode value) { return value == null ? null : value.code(); }
        @Override public CollectionMode convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
