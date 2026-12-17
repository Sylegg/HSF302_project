package vn.edu.hsf302.pickleball.config;

import java.util.Locale;
import org.springframework.security.core.userdetails.User;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.entity.account.Account;

public final class AccountPrincipal extends User {
    private final byte[] coachCredential;

    public static byte[] fingerprint(String hash) {
        try {
            return java.security.MessageDigest.getInstance("SHA-256")
                    .digest(hash.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public boolean currentCoachCredential(Account account) {
        return java.security.MessageDigest.isEqual(coachCredential, fingerprint(account.getPasswordHash()));
    }

    private final String role;
    private final long accountId;
    private final Long staffBranchId;
    private final Long coachId;
    public Long coachId() { return coachId; }
    private final String displayName;
    private final String email;
    private final String phone;

    public AccountPrincipal(Account account) {
        super(account.getPhone(), account.getPasswordHash(), account.isActive(), true, true,
                !"locked".equals(account.getStatus()),
                java.util.List.of(() -> "ROLE_" + account.getRole().toUpperCase(Locale.ROOT)));
        this.coachId = account.getCoachId();
        this.coachCredential = coachId == null ? null : fingerprint(account.getPasswordHash());
        this.role = account.getRole().toLowerCase(Locale.ROOT);
        this.accountId = account.getId();
        this.staffBranchId = account.getStaffBranchId();
        this.email = account.getEmail();
        this.phone = account.getPhone();
        String accountName = account.getDisplayName();
        if (accountName == null || accountName.isBlank()) accountName = email;
        if (accountName == null || accountName.isBlank()) accountName = phone;
        this.displayName = accountName == null ? null : accountName.strip();
    }

    public Actor actor() { return new Actor(accountId, role, staffBranchId); }
    public long accountId() { return accountId; }
    public Long staffBranchId() { return staffBranchId; }
    public String displayName() { return displayName; }
    public String email() { return email; }
    public String phone() { return phone; }
}
