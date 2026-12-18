package vn.edu.hsf302.pickleball.service.coach;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "coach.reminders.enabled", havingValue = "true")
public class CoachReminderScheduler {
    private static final Logger log = LoggerFactory.getLogger(CoachReminderScheduler.class);

    private final CoachReminderService reminders;

    public CoachReminderScheduler(CoachReminderService reminders) {
        this.reminders = reminders;
    }

    @Scheduled(cron = "${coach.reminders.cron}", zone = "${coach.reminders.time-zone}")
    public void sendReminders() {
        var result = reminders.sendConfiguredDate();
        log.info("Coach reminders for {}: sent={}, skipped={}, failed={}",
                result.date(), result.sent(), result.skipped(), result.failed());
    }
}
