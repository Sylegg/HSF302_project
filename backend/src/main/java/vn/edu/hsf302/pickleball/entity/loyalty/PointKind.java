package vn.edu.hsf302.pickleball.entity.loyalty;

/** Point ledger entry kind. Stored as the lowercase code required by CK_point_transaction_point_kind. */
public enum PointKind {
    AWARD, REDEMPTION, REFUND_ADJUSTMENT;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static PointKind of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<PointKind, String> {
        @Override public String convertToDatabaseColumn(PointKind value) { return value == null ? null : value.code(); }
        @Override public PointKind convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
