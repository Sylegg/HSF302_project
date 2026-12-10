package vn.edu.hsf302.pickleball.entity.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(schema = "dbo", name = "account")
public class Account {
    @Id
    @Column(name = "account_id")
    private Long id;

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

    protected Account() {}

    public Long getId() { return id; }
    public String getPhone() { return phone; }
    public String getPasswordHash() { return passwordHash; }
    public String getRole() { return role; }
    public Long getStaffBranchId() { return staffBranchId; }
    public boolean isActive() { return "active".equals(status); }
}
