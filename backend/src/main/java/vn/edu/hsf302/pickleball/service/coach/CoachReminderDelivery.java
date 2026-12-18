package vn.edu.hsf302.pickleball.service.coach;

import jakarta.mail.MessagingException;
import java.io.UnsupportedEncodingException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Objects;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;
import vn.edu.hsf302.pickleball.repository.coach.CoachReminderStore;

@Service
public class CoachReminderDelivery {
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final CoachReminderStore reminders;
    private final JavaMailSender mailSender;
    private final String mailFrom;
    private final ZoneId zone;

    @Autowired
    public CoachReminderDelivery(
            CoachReminderStore reminders,
            ObjectProvider<JavaMailSender> mailSenders,
            @Value("${spring.mail.username:}") String mailFrom,
            @Value("${coach.reminders.time-zone}") String timeZone
    ) {
        this(reminders, mailSenders == null ? null : mailSenders.getIfAvailable(), mailFrom, ZoneId.of(timeZone));
    }

    CoachReminderDelivery(CoachReminderStore reminders, JavaMailSender mailSender, String mailFrom, ZoneId zone) {
        this.reminders = reminders;
        this.mailSender = mailSender;
        this.mailFrom = mailFrom == null ? "" : mailFrom.strip();
        this.zone = zone;
    }

    public boolean isMailConfigured() {
        return mailSender != null && !mailFrom.isEmpty();
    }

    @Transactional
    public boolean deliver(long reservationId, LocalDateTime startUtc, LocalDateTime endUtc) {
        if (!isMailConfigured()) {
            return false;
        }
        CoachReminderRecord reminder = reminders.lockById(reservationId).orElse(null);
        if (!isEligible(reminder, startUtc, endUtc)) {
            return false;
        }
        sendEmail(reminder);
        reminders.markSent(reservationId);
        return true;
    }

    private boolean isEligible(CoachReminderRecord reminder, LocalDateTime startUtc, LocalDateTime endUtc) {
        return reminder != null
                && reminder.reminderSentAt() == null
                && Objects.equals(reminder.reservationStatus(), "confirmed")
                && ("confirmed".equals(reminder.bookingStatus()) || "checked_in".equals(reminder.bookingStatus()))
                && Objects.equals(reminder.coachStatus(), "active")
                && Objects.equals(reminder.accountStatus(), "active")
                && reminder.email() != null
                && !reminder.email().isBlank()
                && reminder.startsAtUtc() != null
                && !reminder.startsAtUtc().isBefore(startUtc)
                && reminder.startsAtUtc().isBefore(endUtc);
    }

    private void sendEmail(CoachReminderRecord reminder) {
        var message = mailSender.createMimeMessage();
        try {
            var helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(mailFrom, "CourtLine Pickleball");
            helper.setTo(reminder.email());
            helper.setSubject("[CourtLine Pickleball] Nhắc lịch dạy sắp tới");
            helper.setText(html(reminder), true);
            message.saveChanges();
            mailSender.send(message);
        } catch (MessagingException | UnsupportedEncodingException error) {
            throw new MailPreparationException("Could not prepare coach session reminder email.", error);
        }
    }

    private String html(CoachReminderRecord reminder) {
        String coachName = escape(blankFallback(reminder.coachName(), "Huấn luyện viên"));
        String branch = escape(blankFallback(reminder.branchName(), "Chi nhánh"));
        String courts = escape(blankFallback(reminder.courts(), "Chưa xác định"));
        String customer = escape(blankFallback(reminder.customerName(), "Khách đặt sân"));
        String phone = escape(blankFallback(reminder.customerPhone(), "Không có"));
        String startsAt = escape(format(reminder.startsAtUtc()));
        String endsAt = escape(format(reminder.endsAtUtc()));
        return """
                <!doctype html>
                <html lang="vi"><body style="margin:0;background:#F8FAFC;font-family:Arial,sans-serif;color:#14251f">
                  <div style="max-width:620px;margin:24px auto;padding:0 16px">
                    <div style="background:#0B4F3A;color:#fff;padding:22px 26px;border-radius:14px 14px 0 0">
                      <strong style="font-size:20px">CourtLine Pickleball</strong>
                      <div style="margin-top:8px;color:#e8f4ed">Nhắc lịch dạy sắp tới</div>
                    </div>
                    <div style="background:#fff;padding:24px 26px;border:1px solid #e2e8f0">
                      <p>Xin chào %s,</p>
                      <p>Đây là thông báo nhắc lịch buổi dạy của bạn:</p>
                      <div style="background:#F8FAFC;border-left:4px solid #C6F135;padding:16px;margin:18px 0;line-height:1.8">
                        <strong>Thời gian:</strong> %s – %s<br>
                        <strong>Chi nhánh:</strong> %s<br>
                        <strong>Sân:</strong> %s<br>
                        <strong>Khách/Lớp:</strong> %s<br>
                        <strong>Điện thoại:</strong> %s<br>
                        <strong>Mã đặt sân:</strong> #%d
                      </div>
                      <p style="font-size:13px;color:#52645d">Thời gian hiển thị theo múi giờ địa phương đã cấu hình.</p>
                    </div>
                    <div style="background:#0B4F3A;color:#e8f4ed;padding:16px 26px;border-radius:0 0 14px 14px;font-size:12px">
                      Nếu cần hỗ trợ, vui lòng liên hệ chi nhánh. Trân trọng, Đội ngũ CourtLine Pickleball.
                    </div>
                  </div>
                </body></html>
                """.formatted(coachName, startsAt, endsAt, branch, courts, customer, phone, reminder.bookingId());
    }

    private String format(LocalDateTime utc) {
        return utc.atZone(ZoneOffset.UTC).withZoneSameInstant(zone).format(DATE_TIME);
    }

    private static String blankFallback(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value);
    }
}
