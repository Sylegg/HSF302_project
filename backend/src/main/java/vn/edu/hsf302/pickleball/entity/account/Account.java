package vn.edu.hsf302.pickleball.entity.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.Nationalized;

@Entity
@DynamicUpdate
@Table(schema = "dbo", name = "account")
public class Account {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "account_id")
    private Long id;

    @Nationalized
    @Column(name = "display_name", length = 160)
    private String displayName;

    @Nationalized
    @Column(name = "phone_normalized", length = 32)
    private String phone;

    @Nationalized
    @Column(name = "email_normalized", length = 254)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "role", nullable = false, length = 16)
    private String role;

    @Column(name = "staff_branch_id")
    private Long staffBranchId;

    @Column(name = "account_status", nullable = false, length = 32)
    private String status;

    @Column(name = "email_verified_at")
    private LocalDateTime emailVerifiedAt;

    @Column(name = "coach_id")
    private Long coachId;
    public Long getCoachId() { return coachId; }
    public static Account pendingCoach(String name, String phone, String email, String hash, long id) {
        Account account = pendingCustomer(name, phone, email, hash);
        account.role = "coach";
        account.coachId = id;
        return account;
    }

    public static Account coach(String name, String phone, String email, String hash, long id) {
        Account account = new Account();
        account.displayName = name;
        account.phone = phone;
        account.email = email;
        account.passwordHash = hash;
        account.role = "coach";
        account.coachId = id;
        account.status = "active";
        return account;
    }

    protected Account() {}

    public static Account newPendingCustomer(String phone, String email, String passwordHash) {
        Account a = new Account();
        a.phone = phone;
        a.email = email;
        a.passwordHash = passwordHash;
        a.role = "customer";
        a.staffBranchId = null;
        a.status = "pending_verification";
        return a;
    }

    public static Account newStaff(String phone, String email, String passwordHash, Long branchId) {
        Account a = new Account();
        a.phone = phone;
        a.email = email;
        a.passwordHash = passwordHash;
        a.role = "staff";
        a.staffBranchId = branchId;
        a.status = "active";
        return a;
    }

    public Long getId() { return id; }
    public String getDisplayName() { return displayName; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getRole() { return role; }
    public Long getStaffBranchId() { return staffBranchId; }
    public String getStatus() { return status; }
    public LocalDateTime getEmailVerifiedAt() { return emailVerifiedAt; }
    public boolean isActive() { return "active".equals(status); }

    public void assignBranch(Long branchId) {
        if (!"staff".equals(role)) {
            throw new IllegalStateException("Only staff accounts can be assigned a branch.");
        }
        staffBranchId = branchId;
    }

    public void markVerified(LocalDateTime now) {
        this.emailVerifiedAt = now;
        this.status = "active";
    }

    public void updatePasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public void replacePendingRegistration(String displayName, String phone, String email, String passwordHash) {
        if (!"pending_verification".equals(status)) {
            throw new IllegalStateException("Only pending accounts can replace registration details.");
        }
        this.displayName = displayName;
        this.phone = phone;
        this.email = email;
        this.passwordHash = passwordHash;
        this.emailVerifiedAt = null;
    }

    public void lock() {
        this.status = "locked";
    }

    public void unlock() {
        this.status = "active";
    }
    public static Account pendingCustomer(String phone, String email, String passwordHash) {
        return pendingCustomer(null, phone, email, passwordHash);
    }

    public static Account pendingCustomer(String displayName, String phone, String email, String passwordHash) {
        Account account = new Account();
        account.role = "customer";
        account.staffBranchId = null;
        account.displayName = displayName;
        account.phone = phone;
        account.email = email;
        account.passwordHash = passwordHash;
        account.status = "pending_verification";
        account.emailVerifiedAt = null;
        return account;
    }

    public static Account staff(String phone, String email, String passwordHash, Long staffBranchId) {
        return staff(null, phone, email, passwordHash, staffBranchId);
    }

    public static Account staff(String displayName, String phone, String email, String passwordHash, Long staffBranchId) {
        Account account = new Account();
        account.role = "staff";
        account.staffBranchId = staffBranchId;
        account.displayName = displayName;
        account.phone = phone;
        account.email = email;
        account.passwordHash = passwordHash;
        account.status = "active";
        account.emailVerifiedAt = null;
        return account;
    }

    public void activate(LocalDateTime verifiedAt) {
        this.status = "active";
        this.emailVerifiedAt = verifiedAt;
    }

    public void requireCoachActivation(String temporaryHash) {
        if (!"coach".equals(role) || "locked".equals(status)) throw new IllegalStateException();
        passwordHash = temporaryHash;
        emailVerifiedAt = null;
        status = "pending_verification";
    }

    public void changePassword(String newPasswordHash) {
        this.passwordHash = newPasswordHash;
    }
}
