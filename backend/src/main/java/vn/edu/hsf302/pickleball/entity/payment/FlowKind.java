package vn.edu.hsf302.pickleball.entity.payment;

/** Direction of a financial transaction. Stored as the lowercase code required by CK_financial_transaction_flow_kind. */
public enum FlowKind {
    RECEIPT, REFUND;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static FlowKind of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<FlowKind, String> {
        @Override public String convertToDatabaseColumn(FlowKind value) { return value == null ? null : value.code(); }
        @Override public FlowKind convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
