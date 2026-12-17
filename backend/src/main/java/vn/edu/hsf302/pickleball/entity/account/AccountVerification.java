package vn.edu.hsf302.pickleball.entity.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(schema = "dbo", name = "account_verification")
public class AccountVerification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "verification_id")
    private Long id;

    @Column(name = "account_id")
    private Long accountId;

    @Nationalized
    @Column(name = "target_email_normalized", nullable = false, length = 254)
    private String targetEmail;

    @Column(name = "purpose", nullable = false, length = 32)
    private String purpose;

    @Column(name = "otp_verifier", nullable = false, length = 256)
    private byte[] otpVerifier;

    @Column(name = "issued_at", nullable = false)
    private LocalDateTime issuedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "resend_count", nullable = false)
    private int resendCount;

    @Column(name = "last_sent_at")
    private LocalDateTime lastSentAt;

    protected AccountVerification() {}

    public static AccountVerification issue(Long accountId, String targetEmail, String purpose,
                                            byte[] otpVerifier, LocalDateTime now, LocalDateTime expiresAt) {
        AccountVerification v = new AccountVerification();
        v.accountId = accountId;
        v.targetEmail = targetEmail;
        v.purpose = purpose;
        v.otpVerifier = otpVerifier;
        v.issuedAt = now;
        v.expiresAt = expiresAt;
        v.failedAttempts = 0;
        v.resendCount = 0;
        v.lastSentAt = now;
        return v;
    }

    public Long getId() { return id; }
    public Long getAccountId() { return accountId; }
    public String getTargetEmail() { return targetEmail; }
    public String getPurpose() { return purpose; }
    public byte[] getOtpVerifier() { return otpVerifier; }
    public LocalDateTime getIssuedAt() { return issuedAt; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public LocalDateTime getConsumedAt() { return consumedAt; }
    public int getFailedAttempts() { return failedAttempts; }
    public int getResendCount() { return resendCount; }
    public LocalDateTime getLastSentAt() { return lastSentAt; }

    public void recordFailedAttempt() { this.failedAttempts++; }
    public void markConsumed(LocalDateTime now) { this.consumedAt = now; }

    // The issue time anchors the 24-hour invitation even when its OTP is rotated.
    public static AccountVerification coachInvitation(Long id, String email, LocalDateTime now) {
        var invitation = issue(id, email, "registration", new byte[32], now, now.plusHours(24));
        invitation.lastSentAt = null;
        return invitation;
    }

    public void sendCoachOtp(byte[] verifier, LocalDateTime now, LocalDateTime expiry) {
        if (lastSentAt != null) resendCount++;
        otpVerifier = verifier;
        lastSentAt = now;
        expiresAt = expiry;
        failedAttempts = 0;
    }

    public void refreshOtp(byte[] newOtpVerifier, LocalDateTime now, LocalDateTime newExpiresAt) {
        this.otpVerifier = newOtpVerifier;
        this.issuedAt = now;
        this.expiresAt = newExpiresAt;
        this.failedAttempts = 0;
        this.resendCount++;
        this.lastSentAt = now;
    }
}
