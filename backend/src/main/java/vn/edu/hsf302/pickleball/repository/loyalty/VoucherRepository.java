package vn.edu.hsf302.pickleball.repository.loyalty;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.loyalty.Voucher;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {
    /** redemptionRequestId is the canonical UUID string; SQL Server compares it as UNIQUEIDENTIFIER. */
    Optional<Voucher> findByCustomerAccountIdAndRedemptionRequestId(long customerAccountId, String redemptionRequestId);

    List<Voucher> findByCustomerAccountIdOrderByIssuedAtDescIdDesc(long customerAccountId);

    @Query(value = "SELECT * FROM dbo.voucher WITH (UPDLOCK, HOLDLOCK) WHERE voucher_id = :id", nativeQuery = true)
    Optional<Voucher> lockById(@Param("id") long id);
}
