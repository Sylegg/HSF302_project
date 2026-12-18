package vn.edu.hsf302.pickleball.service.coach;

import java.time.LocalDateTime;

public record CoachReminderRecord(
        long reservationId,
        long bookingId,
        String email,
        String coachName,
        String branchName,
        String courts,
        String customerName,
        String customerPhone,
        LocalDateTime startsAtUtc,
        LocalDateTime endsAtUtc,
        String reservationStatus,
        String bookingStatus,
        String coachStatus,
        String accountStatus,
        LocalDateTime reminderSentAt
) {}
