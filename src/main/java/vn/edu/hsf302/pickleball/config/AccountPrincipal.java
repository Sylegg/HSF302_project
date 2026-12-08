package vn.edu.hsf302.pickleball.config;

import java.util.Locale;
import org.springframework.security.core.userdetails.User;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.entity.account.Account;

public final class AccountPrincipal extends User {
    private final String role;
    private final long accountId;
    private final Long staffBranchId;

    public AccountPrincipal(Account account) {
        super(account.getPhone(), account.getPasswordHash(), account.isActive(), true, true, true,
                java.util.List.of(() -> "ROLE_" + account.getRole().toUpperCase(Locale.ROOT)));
        this.role = account.getRole().toLowerCase(Locale.ROOT);
        this.accountId = account.getId();
        this.staffBranchId = account.getStaffBranchId();
    }

    public Actor actor() { return new Actor(accountId, role, staffBranchId); }
    public long accountId() { return accountId; }
    public Long staffBranchId() { return staffBranchId; }
}
