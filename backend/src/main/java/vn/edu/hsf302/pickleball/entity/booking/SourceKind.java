package vn.edu.hsf302.pickleball.entity.booking;

/** Stored as the lowercase database code. */
public enum SourceKind {
    ONLINE, WALK_IN;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static SourceKind of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<SourceKind, String> {
        @Override public String convertToDatabaseColumn(SourceKind value) { return value == null ? null : value.code(); }
        @Override public SourceKind convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
