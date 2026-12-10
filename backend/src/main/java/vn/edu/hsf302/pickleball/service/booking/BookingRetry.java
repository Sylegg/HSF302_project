package vn.edu.hsf302.pickleball.service.booking;

import java.util.function.Supplier;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Retries a whole transactional use case up to two more times when SQL Server chooses it as a deadlock
 * victim (error 1205). Must wrap the transactional call from outside, never run inside a transaction.
 */
@Component
public class BookingRetry {
    private static final int RETRIES = 2;

    public <T> T run(Supplier<T> useCase) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("BookingRetry must wrap a transaction, not run inside one");
        }
        for (int attempt = 0; ; attempt++) {
            try {
                return useCase.get();
            } catch (PessimisticLockingFailureException deadlock) {
                if (attempt >= RETRIES) throw deadlock;
            }
        }
    }
}
