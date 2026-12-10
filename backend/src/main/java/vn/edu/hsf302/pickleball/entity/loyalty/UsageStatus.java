package vn.edu.hsf302.pickleball.entity.loyalty;

/** Voucher usage lifecycle. Stored as the lowercase code required by CK_voucher_usage_usage_status. */
public enum UsageStatus {
    HELD, USED, RELEASED, RESTORED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static UsageStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    /** Statuses that occupy the voucher and the Order (UX_voucher_usage_20/21). */
    public boolean effective() { return this == HELD || this == USED; }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<UsageStatus, String> {
        @Override public String convertToDatabaseColumn(UsageStatus value) { return value == null ? null : value.code(); }
        @Override public UsageStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
