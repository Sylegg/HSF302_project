package vn.edu.hsf302.pickleball.service.coach;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.mail.Session;
import jakarta.mail.Multipart;
import jakarta.mail.internet.MimeMessage;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import vn.edu.hsf302.pickleball.repository.coach.CoachReminderStore;

class CoachReminderServiceTest {
    private static final ZoneId HCMC = ZoneId.of("Asia/Ho_Chi_Minh");

    @Test
    void computesConfiguredLocalDayAsUtcRangeAndReportsEachDeliveryOutcome() {
        var store = mock(CoachReminderStore.class);
        var delivery = mock(CoachReminderDelivery.class);
        var service = new CoachReminderService(store, delivery, 1, 1, HCMC);
        var date = LocalDate.of(2026, 12, 17);
        LocalDateTime startUtc = LocalDateTime.of(2026, 12, 16, 17, 0);
        LocalDateTime endUtc = LocalDateTime.of(2026, 12, 17, 17, 0);
        when(delivery.isMailConfigured()).thenReturn(true);
        when(store.findDueReservationIds(startUtc, endUtc)).thenReturn(List.of(1L, 2L, 3L));
        when(delivery.deliver(1L, startUtc, endUtc)).thenReturn(true);
        when(delivery.deliver(2L, startUtc, endUtc)).thenReturn(false);
        when(delivery.deliver(3L, startUtc, endUtc)).thenThrow(new MailSendException("SMTP unavailable"));

        var result = service.sendForDate(date);

        assertEquals(date, result.date());
        assertEquals(1, result.sent());
        assertEquals(1, result.skipped());
        assertEquals(1, result.failed());
        verify(store).findDueReservationIds(startUtc, endUtc);
    }

    @Test
    void configuredSchedulerAndManualTomorrowUseTheirConfiguredDayOffsets() {
        var store = mock(CoachReminderStore.class);
        var delivery = mock(CoachReminderDelivery.class);
        when(delivery.isMailConfigured()).thenReturn(true);
        Clock clock = Clock.fixed(Instant.parse("2026-12-16T18:00:00Z"), HCMC);
        var service = new CoachReminderService(store, delivery, 3, 1, HCMC, clock);
        LocalDateTime manualStartUtc = LocalDateTime.of(2026, 12, 17, 17, 0);
        LocalDateTime manualEndUtc = LocalDateTime.of(2026, 12, 18, 17, 0);
        LocalDateTime scheduledStartUtc = LocalDateTime.of(2026, 12, 19, 17, 0);
        LocalDateTime scheduledEndUtc = LocalDateTime.of(2026, 12, 20, 17, 0);
        when(store.findDueReservationIds(manualStartUtc, manualEndUtc)).thenReturn(List.of());
        when(store.findDueReservationIds(scheduledStartUtc, scheduledEndUtc)).thenReturn(List.of());

        assertEquals(LocalDate.of(2026, 12, 18), service.sendTomorrow().date());
        assertEquals(LocalDate.of(2026, 12, 20), service.sendConfiguredDate().date());
        verify(store).findDueReservationIds(manualStartUtc, manualEndUtc);
        verify(store).findDueReservationIds(scheduledStartUtc, scheduledEndUtc);
    }

    @Test
    void doesNotQueryOrSendWhenSmtpIsNotConfigured() {
        var store = mock(CoachReminderStore.class);
        var delivery = mock(CoachReminderDelivery.class);
        when(delivery.isMailConfigured()).thenReturn(false);
        var service = new CoachReminderService(store, delivery, 1, 1, HCMC);

        var result = service.sendForDate(LocalDate.of(2026, 12, 17));

        assertEquals(0, result.sent());
        verify(store, never()).findDueReservationIds(any(LocalDateTime.class), any(LocalDateTime.class));
        verify(delivery, never()).deliver(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class));
    }

    @Test
    void sendsHtmlAndMarksOnlyOnceAfterSuccessAndSkipsCancelledOrAlreadySentRows() {
        var store = mock(CoachReminderStore.class);
        var sender = mock(JavaMailSender.class);
        var message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        var delivery = new CoachReminderDelivery(store, sender, "courtline@example.com", HCMC);
        LocalDateTime start = LocalDateTime.of(2026, 12, 16, 17, 0);
        LocalDateTime end = LocalDateTime.of(2026, 12, 17, 17, 0);
        when(store.lockById(10L)).thenReturn(
                Optional.of(record("confirmed", "confirmed", "active", "active", null)),
                Optional.of(record("confirmed", "confirmed", "active", "active", LocalDateTime.now()))
        );
        when(store.lockById(11L)).thenReturn(
                Optional.of(record("cancelled", "cancelled", "active", "active", null))
        );

        assertTrue(delivery.deliver(10L, start, end));
        assertFalse(delivery.deliver(10L, start, end));
        assertFalse(delivery.deliver(11L, start, end));

        verify(sender).send(message);
        verify(store).markSent(10L);
        verify(store, never()).markSent(11L);
        try {
            Object content = message.getContent();
            String html = content instanceof Multipart multipart
                    ? multipart.getBodyPart(0).getContent().toString()
                    : content.toString();
            assertTrue(html.contains("CourtLine Pickleball"));
            assertTrue(html.contains("S&acirc;n 1"));
            assertTrue(html.contains("17/12/2026 00:30"));
        } catch (Exception error) {
            throw new AssertionError(error);
        }
    }

    @Test
    void failedEmailIsNotMarkedAsSent() {
        var store = mock(CoachReminderStore.class);
        var sender = mock(JavaMailSender.class);
        var message = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(message);
        org.mockito.Mockito.doThrow(new MailSendException("SMTP unavailable")).when(sender).send(message);
        when(store.lockById(10L)).thenReturn(
                Optional.of(record("confirmed", "confirmed", "active", "active", null))
        );
        var delivery = new CoachReminderDelivery(store, sender, "courtline@example.com", HCMC);

        org.junit.jupiter.api.Assertions.assertThrows(
                MailSendException.class,
                () -> delivery.deliver(10L, LocalDateTime.of(2026, 12, 16, 17, 0),
                        LocalDateTime.of(2026, 12, 17, 17, 0))
        );

        verify(store, never()).markSent(10L);
    }

    private static CoachReminderRecord record(
            String reservationStatus,
            String bookingStatus,
            String coachStatus,
            String accountStatus,
            LocalDateTime reminderSentAt
    ) {
        return new CoachReminderRecord(
                10L, 99L, "coach@gmail.com", "HLV <một>", "Chi nhánh", "Sân 1",
                "Khách hàng", "0901234567",
                LocalDateTime.of(2026, 12, 16, 17, 30),
                LocalDateTime.of(2026, 12, 16, 18, 30),
                reservationStatus, bookingStatus, coachStatus, accountStatus, reminderSentAt
        );
    }
}
