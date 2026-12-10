package vn.edu.hsf302.pickleball.dto.loyalty;

import java.time.Instant;
import java.util.List;

/**
 * JSON contract of the Loyalty module (UC-029, UC-030). IDs travel as strings (BIGINT safe), money as decimal
 * strings and timestamps as UTC instants.
 */
public final class LoyaltyApi {
    private LoyaltyApi() {}

    // ---- requests -------------------------------------------------------------------------------

    public record VoucherOfferRequest(String title, Integer pointsCost, String discountAmount, String minOrderAmount,
                                      Boolean active) {}

    /** redemptionRequestId is a UUID created by the client once per intent and kept on every retry. */
    public record RedeemRequest(String redemptionRequestId, String voucherOfferId) {}

    // ---- views ----------------------------------------------------------------------------------

    public record VoucherOfferView(String voucherOfferId, String title, int pointsCost, String discountAmount,
                                   String minOrderAmount, boolean active) {}

    /** status: available, held, used or expired, derived from expires_at and the effective usage. */
    public record VoucherView(String voucherId, String voucherOfferId, String discountAmount, Instant expiresAt,
                              String status) {}

    public record LedgerEntry(String pointTransactionId, String kind, int points, Instant recordedAt) {}

    public record LoyaltyView(long pointsBalance, List<LedgerEntry> ledger, List<VoucherView> vouchers) {
        public LoyaltyView {
            ledger = List.copyOf(ledger);
            vouchers = List.copyOf(vouchers);
        }
    }
}
