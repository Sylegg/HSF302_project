package vn.edu.hsf302.pickleball.service.payment;

import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** Polls the provider for online attempts still pending after two minutes (callbacks cannot reach localhost). */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "payment.poll-job.enabled", havingValue = "true", matchIfMissing = true)
class OnlinePaymentPollJob {
    private static final Logger LOG = LoggerFactory.getLogger(OnlinePaymentPollJob.class);
    private static final Duration MINIMUM_AGE = Duration.ofMinutes(2);
    private static final int BATCH = 20;

    private final OnlinePaymentService payments;

    OnlinePaymentPollJob(OnlinePaymentService payments) {
        this.payments = payments;
    }

    @Scheduled(fixedDelayString = "${payment.poll-job.delay-ms:60000}", initialDelay = 40000)
    void poll() {
        try {
            payments.pollPending(MINIMUM_AGE, BATCH);
        } catch (RuntimeException error) {
            LOG.warn("Payment poll job skipped: {}", error.getMessage());
        }
    }
}
