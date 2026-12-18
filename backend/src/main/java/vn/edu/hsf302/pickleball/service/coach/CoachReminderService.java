package vn.edu.hsf302.pickleball.service.coach;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Clock;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.repository.coach.CoachReminderStore;

@Service
public class CoachReminderService {
    private static final Logger log = LoggerFactory.getLogger(CoachReminderService.class);

    private final CoachReminderStore reminders;
    private final CoachReminderDelivery delivery;
    private final int daysBefore;
    private final int manualDaysBefore;
    private final ZoneId zone;
    private final Clock clock;

    @Autowired
    public CoachReminderService(
            CoachReminderStore reminders,
            CoachReminderDelivery delivery,
            @org.springframework.beans.factory.annotation.Value("${coach.reminders.days-before}") int daysBefore,
            @org.springframework.beans.factory.annotation.Value("${coach.reminders.manual-days-before}") int manualDaysBefore,
            @org.springframework.beans.factory.annotation.Value("${coach.reminders.time-zone}") String timeZone
    ) {
        this(reminders, delivery, daysBefore, manualDaysBefore, ZoneId.of(timeZone));
    }

    CoachReminderService(
            CoachReminderStore reminders,
            CoachReminderDelivery delivery,
            int daysBefore,
            int manualDaysBefore,
            ZoneId zone
    ) {
        this(reminders, delivery, daysBefore, manualDaysBefore, zone, Clock.system(zone));
    }

    CoachReminderService(
            CoachReminderStore reminders,
            CoachReminderDelivery delivery,
            int daysBefore,
            int manualDaysBefore,
            ZoneId zone,
            Clock clock
    ) {
        if (daysBefore < 1 || manualDaysBefore < 1) {
            throw new IllegalArgumentException("Coach reminder day offsets must be at least one.");
        }
        this.reminders = reminders;
        this.delivery = delivery;
        this.daysBefore = daysBefore;
        this.manualDaysBefore = manualDaysBefore;
        this.zone = zone;
        this.clock = clock;
    }

    public ReminderRun sendConfiguredDate() {
        return sendForDate(LocalDate.now(clock.withZone(zone)).plusDays(daysBefore));
    }

    public ReminderRun sendTomorrow() {
        return sendForDate(LocalDate.now(clock.withZone(zone)).plusDays(manualDaysBefore));
    }

    ReminderRun sendForDate(LocalDate date) {
        if (!delivery.isMailConfigured()) {
            log.info("Coach reminders skipped because SMTP is not configured.");
            return new ReminderRun(date, 0, 0, 0);
        }
        LocalDateTime startUtc = date.atStartOfDay(zone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        LocalDateTime endUtc = date.plusDays(1).atStartOfDay(zone)
                .withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        List<Long> candidateIds = reminders.findDueReservationIds(startUtc, endUtc);
        int sent = 0;
        int skipped = 0;
        int failed = 0;
        for (long reservationId : candidateIds) {
            try {
                if (delivery.deliver(reservationId, startUtc, endUtc)) {
                    sent++;
                } else {
                    skipped++;
                }
            } catch (MailException error) {
                failed++;
                log.warn("Could not send coach reminder for reservation {}: {}", reservationId, error.getMessage());
            }
        }
        return new ReminderRun(date, sent, skipped, failed);
    }

    public record ReminderRun(LocalDate date, int sent, int skipped, int failed) {}
}
