package vn.edu.hsf302.pickleball.repository.account;

import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.account.Account;

public interface AccountRepository extends JpaRepository<Account, Long> {
    @org.springframework.data.jpa.repository.Query(value = "SELECT COUNT(*) FROM dbo.coach WHERE coach_id=:id AND coach_status='active'", nativeQuery = true)
    int activeCoach(@org.springframework.data.repository.query.Param("id") Long id);

    interface CustomerStats {
        Long getAccountId();
        Long getPoints();
        Long getBookings();
    }

    @Query(value = """
            SELECT a.account_id AS accountId,
                COALESCE((SELECT SUM(CAST(p.point_delta AS BIGINT)) FROM dbo.point_transaction p
                          WHERE p.customer_account_id = a.account_id), 0) AS points,
                (SELECT COUNT_BIG(*) FROM dbo.booking b WHERE b.customer_account_id = a.account_id) AS bookings
            FROM dbo.account a WHERE a.role = 'customer'
            """, nativeQuery = true)
    List<CustomerStats> customerStats();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.id = :id")
    Optional<Account> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Account> findByCoachId(Long coachId);

    Optional<Account> findByPhone(String phone);
    Optional<Account> findByEmail(String email);
    Optional<Account> findByEmailIgnoreCase(String email);
    boolean existsByPhone(String phone);
    boolean existsByEmail(String email);
    List<Account> findByRoleNotOrderByIdDesc(String role);
}
