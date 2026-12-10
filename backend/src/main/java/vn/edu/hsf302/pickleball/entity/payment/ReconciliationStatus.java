package vn.edu.hsf302.pickleball.entity.payment;

/** Stored as the lowercase code required by CK_financial_transaction_reconciliation_status. */
public enum ReconciliationStatus {
    PENDING, NOT_REQUIRED, RECONCILED;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static ReconciliationStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<ReconciliationStatus, String> {
        @Override public String convertToDatabaseColumn(ReconciliationStatus value) { return value == null ? null : value.code(); }
        @Override public ReconciliationStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
