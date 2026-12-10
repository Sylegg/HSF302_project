package vn.edu.hsf302.pickleball.entity.payment;

/** Stored as the lowercase code required by CK_financial_transaction_verification_status. */
public enum VerificationStatus {
    UNVERIFIED, VERIFIED, REJECTED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static VerificationStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<VerificationStatus, String> {
        @Override public String convertToDatabaseColumn(VerificationStatus value) { return value == null ? null : value.code(); }
        @Override public VerificationStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
