package vn.edu.hsf302.pickleball.service;

import java.security.MessageDigest;
import java.util.Objects;
import java.util.UUID;
import java.util.function.LongSupplier;
import vn.edu.hsf302.pickleball.repository.booking.BookingRequestRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.BookingRequestPayload;
import vn.edu.hsf302.pickleball.exception.ContractException;

@Service
public class BookingRequestGuard {
    private final BookingRequestRepository requests;

    public BookingRequestGuard(BookingRequestRepository requests) {
        this.requests = requests;
    }

    /**
     * Call after access and input checks, before taking resource locks. The writer
     * creates the Booking, principal Order and allocations in this transaction.
     * JPA callers flush the writer's inserts before returning the Booking ID.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public long execute(long actorId, UUID requestId, BookingRequestPayload intent, LongSupplier writer) {
        Objects.requireNonNull(requestId);
        byte[] fingerprint = intent.fingerprint();
        acquireLock(actorId, requestId);

        var previous = requests.findPrevious(actorId, requestId);
        if (!previous.isEmpty()) {
            var booking = previous.getFirst();
            if (!MessageDigest.isEqual(fingerprint, booking.fingerprint())) {
                throw ContractException.idempotencyConflict();
            }
            return booking.id();
        }

        long id = writer.getAsLong();
        int updated = requests.bindRequest(id, actorId, intent.branchId(), requestId, fingerprint);
        if (updated != 1) {
            throw new IllegalStateException("Booking writer did not persist a new Booking for this actor and branch");
        }
        return id;
    }

    private void acquireLock(long actorId, UUID requestId) {
        Integer result = requests.acquireLock(actorId, requestId);
        if (result == null || result < 0) {
            throw ContractException.temporarilyUnavailable();
        }
    }
}
