package vn.edu.hsf302.pickleball.service.payment;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import jakarta.mail.MessagingException;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundView;
import vn.edu.hsf302.pickleball.repository.payment.PaymentLedgerStore;

/** Plain notice to the account email after an admin marks a transfer refund as paid. */
@Component
public class RefundMailer {
    private static final Logger LOG = LoggerFactory.getLogger(RefundMailer.class);
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(ZONE);

    private final PaymentLedgerStore ledger;
    private final JavaMailSender mailSender;
    private final String mailFrom;

    public RefundMailer(PaymentLedgerStore ledger, ObjectProvider<JavaMailSender> mailSenderProvider,
                        @Value("${spring.mail.username:}") String mailFrom) {
        this.ledger = ledger;
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
    }

    /** Null when the message was sent. Otherwise a short notice that the refund itself still stands. */
    public String notify(RefundView view, Payout destination) {
        if (view.orderId() == null) return "Không xác định được đơn để gửi email. Khoản hoàn đã được ghi nhận.";
        long orderId = Long.parseLong(view.orderId());
        String email = ledger.customerEmail(orderId).orElse("");
        if (email.isBlank()) return "Đơn không có email đăng ký. Khoản hoàn đã được ghi nhận.";
        if (mailSender == null || mailFrom.isEmpty()) {
            LOG.info("SMTP not configured; skip refund email for order {}", orderId);
            return "Chưa cấu hình email. Khoản hoàn đã được ghi nhận.";
        }
        String orderCode = "ORD-" + orderId;
        String service = oneLine(ledger.serviceNames(orderId));
        String amount = money(view.completedAmount() != null ? view.completedAmount() : view.requestedAmount());
        Instant at = view.payout() == null || view.payout().processedAt() == null ? Instant.now() : view.payout().processedAt();
        String body = """
                Xin chào,

                Yêu cầu hoàn tiền đã được duyệt. Tiền đã được chuyển khoản thủ công tới tài khoản bạn đã đăng ký.

                Mã đơn: %s
                Tên dịch vụ: %s
                Số tiền hoàn: %s
                Thời gian hoàn: %s
                Số tài khoản nhận: %s
                Ngân hàng: %s

                CourtLine Pickleball
                """.formatted(orderCode, service, amount, WHEN.format(at), destination.account(), destination.bank());
        try {
            var message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(mailFrom, "CourtLine Pickleball");
            helper.setTo(email);
            helper.setSubject("[CourtLine Pickleball] Đã hoàn tiền cho đơn " + orderCode);
            helper.setText(body, false);
            mailSender.send(message);
            LOG.info("Sent refund email for order {} to {}", orderId, email);
            return null;
        } catch (MailException | MessagingException | java.io.UnsupportedEncodingException ex) {
            LOG.error("Failed to send refund email for order {} to {}: {}", orderId, email, ex.getMessage());
            return "Đã duyệt hoàn tiền nhưng chưa gửi được email cho khách.";
        }
    }

    /** Null when sent. Cash pickup has no bank account in the message. */
    public String notifyCash(RefundView view) {
        if (view.orderId() == null) return "Không xác định được đơn để gửi email. Khoản hoàn đã được ghi nhận.";
        long orderId = Long.parseLong(view.orderId());
        String email = ledger.customerEmail(orderId).orElse("");
        if (email.isBlank()) return "Đơn không có email đăng ký. Khoản hoàn đã được ghi nhận.";
        if (mailSender == null || mailFrom.isEmpty()) {
            LOG.info("SMTP not configured; skip cash refund email for order {}", orderId);
            return "Chưa cấu hình email. Khoản hoàn đã được ghi nhận.";
        }
        String orderCode = "ORD-" + orderId;
        String service = oneLine(ledger.serviceNames(orderId));
        String amount = money(view.completedAmount() != null ? view.completedAmount() : view.requestedAmount());
        Instant at = view.payout() == null || view.payout().processedAt() == null ? Instant.now() : view.payout().processedAt();
        String body = """
                Xin chào,

                Yêu cầu hoàn tiền đã được xác nhận. Bạn đã nhận tiền mặt tại chi nhánh.

                Mã đơn: %s
                Tên dịch vụ: %s
                Số tiền hoàn: %s
                Thời gian hoàn: %s
                Cách nhận: Tiền mặt tại chi nhánh

                CourtLine Pickleball
                """.formatted(orderCode, service, amount, WHEN.format(at));
        try {
            var message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(mailFrom, "CourtLine Pickleball");
            helper.setTo(email);
            helper.setSubject("[CourtLine Pickleball] Đã hoàn tiền mặt cho đơn " + orderCode);
            helper.setText(body, false);
            mailSender.send(message);
            LOG.info("Sent cash refund email for order {} to {}", orderId, email);
            return null;
        } catch (MailException | MessagingException | java.io.UnsupportedEncodingException ex) {
            LOG.error("Failed to send cash refund email for order {} to {}: {}", orderId, email, ex.getMessage());
            return "Đã xác nhận hoàn tiền nhưng chưa gửi được email cho khách.";
        }
    }

    private static String oneLine(String value) {
        String cleaned = value == null ? "" : value.replaceAll("\\s+", " ").strip();
        return cleaned.isBlank() ? "Dịch vụ đã thanh toán" : cleaned;
    }

    private static String money(String raw) {
        if (raw == null || raw.isBlank()) return "";
        var format = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        format.setMaximumFractionDigits(0);
        return format.format(new BigDecimal(raw)) + " VND";
    }
}
