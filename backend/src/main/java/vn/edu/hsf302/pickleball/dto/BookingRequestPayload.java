package vn.edu.hsf302.pickleball.dto;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Validated and normalized server-side intent, independent of quotes and mutable Booking state. */
public record BookingRequestPayload(long branchId, long courtTypeId, int courtCount,
        Instant startsAt, Instant endsAt, String collectionMode, Long customerAccountId,
        String walkInName, String walkInPhone, CoachSlot coachSlot, Long voucherId) {

    public BookingRequestPayload(long branchId, long courtTypeId, int courtCount, Instant startsAt, Instant endsAt,
            String collectionMode, Long customerAccountId, String walkInName, String walkInPhone, CoachSlot coachSlot) {
        this(branchId, courtTypeId, courtCount, startsAt, endsAt, collectionMode, customerAccountId, walkInName,
                walkInPhone, coachSlot, null);
    }

    public BookingRequestPayload withVoucher(Long id) {
        return new BookingRequestPayload(branchId, courtTypeId, courtCount, startsAt, endsAt, collectionMode,
                customerAccountId, walkInName, walkInPhone, coachSlot, id);
    }

    public record CoachSlot(long coachId, Instant startsAt, Instant endsAt) {}

    public byte[] fingerprint() {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
        append(digest, "booking-request-v1");
        append(digest, branchId);
        append(digest, courtTypeId);
        append(digest, courtCount);
        append(digest, millis(startsAt));
        append(digest, millis(endsAt));
        append(digest, collectionMode);
        append(digest, customerAccountId);
        append(digest, walkInName);
        append(digest, walkInPhone);
        append(digest, coachSlot == null ? null : coachSlot.coachId());
        append(digest, coachSlot == null ? null : millis(coachSlot.startsAt()));
        append(digest, coachSlot == null ? null : millis(coachSlot.endsAt()));
        // Preserve fingerprints of requests made before voucher selection was introduced.
        if (voucherId != null) append(digest, voucherId);
        return digest.digest();
    }

    private static Instant millis(Instant value) {
        return value.truncatedTo(ChronoUnit.MILLIS);
    }

    private static void append(MessageDigest digest, Object value) {
        if (value == null) {
            digest.update(ByteBuffer.allocate(Integer.BYTES).putInt(-1).array());
            return;
        }
        byte[] bytes = value.toString().getBytes(StandardCharsets.UTF_8);
        digest.update(ByteBuffer.allocate(Integer.BYTES).putInt(bytes.length).array());
        digest.update(bytes);
    }
}
