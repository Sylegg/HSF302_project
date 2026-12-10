package vn.edu.hsf302.pickleball.entity.payment;

/** Payment attempt lifecycle. Stored as the lowercase code required by CK_payment_attempt_attempt_status. */
public enum AttemptStatus {
    PENDING, RECONCILIATION, SUCCEEDED, FAILED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static AttemptStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<AttemptStatus, String> {
        @Override public String convertToDatabaseColumn(AttemptStatus value) { return value == null ? null : value.code(); }
        @Override public AttemptStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
