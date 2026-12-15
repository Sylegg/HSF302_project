package vn.edu.hsf302.pickleball.controller.booking;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.SessionScope;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.BookingRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;

/** A search survives login's session ID rotation. It does not reserve any courts. */
@Component
@SessionScope
public class BookingSelections {
    private static final Duration LIFETIME = Duration.ofMinutes(10);
    private static final int MAX_SELECTIONS = 10;
    private final LinkedHashMap<String, Entry> entries = new LinkedHashMap<>();

    public record Selection(String branchId, String courtTypeId, LocalDate date,
                            String startTime, String endTime, Integer courtCount) {}

    private record Entry(Selection selection, long owner, Instant expiresAt) {}

    synchronized String remember(Selection selection, Actor actor, Instant now) {
        entries.values().removeIf(entry -> !entry.expiresAt().isAfter(now));
        if (entries.size() >= MAX_SELECTIONS) entries.pollFirstEntry();
        String id = UUID.randomUUID().toString();
        entries.put(id, new Entry(selection, actor.accountId(), now.plus(LIFETIME)));
        return id;
    }

    synchronized Selection require(String id, Actor actor, Instant now) {
        Entry entry = entries.get(id);
        if (!"customer".equals(actor.role()) || actor.accountId() <= 0) {
            throw ContractException.forbidden("Chỉ khách hàng được xác nhận đặt sân.");
        }
        if (entry == null || !entry.expiresAt().isAfter(now)
                || (entry.owner() != 0 && entry.owner() != actor.accountId())) {
            throw invalidSelection();
        }
        if (entry.owner() == 0) {
            entries.put(id, new Entry(entry.selection(), actor.accountId(), entry.expiresAt()));
        }
        return entry.selection();
    }

    void verify(BookingRequest request, Actor actor, Instant now) {
        // Reuse the selection ID as the idempotency key, including across reloads and retries.
        Selection saved = require(request.bookingRequestId(), actor, now);
        Selection submitted = new Selection(request.branchId(), request.courtTypeId(), request.date(),
                request.startTime(), request.endTime(), request.courtCount());
        if (!saved.equals(submitted)) throw invalidSelection();
    }

    private static ContractException invalidSelection() {
        return ContractException.conflict("INVALID_BOOKING_SELECTION",
                "Lịch đặt không hợp lệ hoặc đã hết hạn. Vui lòng tra cứu lại.");
    }
}
