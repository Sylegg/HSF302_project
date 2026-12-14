package vn.edu.hsf302.pickleball.service.loyalty;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyLedgerStore;

/**
 * Releases vouchers left held on cancelled Orders (the Booking expiry job cancels the Order but does not know about
 * vouchers) and awards points for Orders completed outside the Booking check-out.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "loyalty.maintenance-job.enabled", havingValue = "true", matchIfMissing = true)
class LoyaltyMaintenanceJob {
    private static final Logger LOG = LoggerFactory.getLogger(LoyaltyMaintenanceJob.class);
    private static final int BATCH = 50;
    private static final int AWARD_WINDOW_DAYS = 30;

    private final LoyaltyLedgerStore ledger;
    private final LoyaltyMaintenance maintenance;

    LoyaltyMaintenanceJob(LoyaltyLedgerStore ledger, LoyaltyMaintenance maintenance) {
        this.ledger = ledger;
        this.maintenance = maintenance;
    }

    @Scheduled(fixedDelayString = "${loyalty.maintenance-job.delay-ms:60000}", initialDelay = 45000)
    void run() {
        try {
            for (long orderId : ledger.staleHeldVoucherOrders(BATCH)) {
                try {
                    if (maintenance.releaseForCancelledOrder(orderId)) LOG.info("Voucher released for cancelled order {}", orderId);
                } catch (RuntimeException error) {
                    LOG.warn("Could not release voucher of order {}: {}", orderId, error.getMessage());
                }
            }
            for (long orderId : ledger.unawardedCompletedOrders(AWARD_WINDOW_DAYS, BATCH)) {
                try {
                    maintenance.award(orderId);
                } catch (RuntimeException error) {
                    LOG.warn("Could not award points for order {}: {}", orderId, error.getMessage());
                }
            }
        } catch (RuntimeException error) {
            LOG.warn("Loyalty maintenance job skipped: {}", error.getMessage());
        }
    }
}
