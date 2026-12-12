package vn.edu.hsf302.pickleball.entity.tournament;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "tournament")
public class Tournament {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "tournament_id")
    private Long id;

    @Column(name = "branch_id", nullable = false)
    private long branchId;

    @Column(name = "created_by_account_id", nullable = false)
    private long createdByAccountId;
    @Column(name = "registration_opens_at")
    private LocalDateTime registrationStart;
    @Column(name = "registration_closes_at")
    private LocalDateTime registrationEnd;
    @Column(name = "team_capacity", nullable = false)
    private int maxTeams;
    @Column(name = "tournament_status", nullable = false, length = 32)
    private String status;
    @Column(name = "prize_description", length = 1000, columnDefinition = "nvarchar(1000)")
    private String prizeDescription;

    /** Khởi tạo entity để JPA đọc dữ liệu. */
    protected Tournament() {}

    /** Tạo giải nháp cho chi nhánh. */
    public Tournament(long branchId, long createdByAccountId) {
        this.branchId = branchId;
        this.createdByAccountId = createdByAccountId;
        this.status = "draft";
    }

    /** Cập nhật cấu hình giải đấu. */
    public void configure(LocalDateTime start, LocalDateTime end, int capacity, String prize) {
        registrationStart = start;
        registrationEnd = end;
        maxTeams = capacity;
        prizeDescription = prize;
    }

    /** Chuyển giải sang trạng thái mở đăng ký. */
    public void openRegistration() { status = "registration_open"; }
    /** Chuyển giải sang trạng thái đóng đăng ký. */
    public void closeRegistration() { status = "registration_closed"; }

    /** Mở giai đoạn thi đấu sau khi đã sinh nhánh. */
    public void startMatches() { status = "in_progress"; }

    /** Kết thúc giải sau khi ghi kết quả chung kết. */
    public void completeMatches() { status = "completed"; }

    /** Chuyển giải sang trạng thái đã hủy. */
    public void cancel() { status = "cancelled"; }

    /** Trả ID của giải. */
    public Long getId() { return id; }
    /** Trả ID chi nhánh tổ chức. */
    public long getBranchId() { return branchId; }
    /** Trả thời điểm mở đăng ký. */
    public LocalDateTime getRegistrationStart() { return registrationStart; }
    /** Trả thời điểm đóng đăng ký. */
    public LocalDateTime getRegistrationEnd() { return registrationEnd; }
    /** Trả số đội tối đa. */
    public int getMaxTeams() { return maxTeams; }
    /** Trả trạng thái hiện tại của giải. */
    public String getStatus() { return status; }
    /** Trả mô tả giải thưởng. */
    public String getPrizeDescription() { return prizeDescription; }
}
