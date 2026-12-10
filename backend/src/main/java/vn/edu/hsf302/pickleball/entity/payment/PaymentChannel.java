package vn.edu.hsf302.pickleball.entity.payment;

/**
 * Collection channel of a payment attempt. payment_attempt.channel has no CHECK constraint, so these lowercase
 * codes are the module convention (PROPOSED) until the team confirms the domain.
 */
public enum PaymentChannel {
    ONLINE, CASH, BANK_TRANSFER;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static PaymentChannel of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<PaymentChannel, String> {
        @Override public String convertToDatabaseColumn(PaymentChannel value) { return value == null ? null : value.code(); }
        @Override public PaymentChannel convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
