package vn.edu.hsf302.pickleball.entity.loyalty;

/** Stored as the lowercase code required by CK_voucher_offer_offer_status. */
public enum OfferStatus {
    ACTIVE, INACTIVE;

    public String code() { return name().toLowerCase(java.util.Locale.ROOT); }

    public static OfferStatus of(String code) { return valueOf(code.toUpperCase(java.util.Locale.ROOT)); }

    @jakarta.persistence.Converter(autoApply = true)
    public static class Converter implements jakarta.persistence.AttributeConverter<OfferStatus, String> {
        @Override public String convertToDatabaseColumn(OfferStatus value) { return value == null ? null : value.code(); }
        @Override public OfferStatus convertToEntityAttribute(String code) { return code == null ? null : of(code); }
    }
}
