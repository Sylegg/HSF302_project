package vn.edu.hsf302.pickleball.repository.loyalty;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;

public interface VoucherUsageRepository extends JpaRepository<VoucherUsage, Long> {
    /** Rows that still occupy a voucher: held or used. Compares the stored code, not the enum name. */
    @Query(value = """
            SELECT * FROM dbo.voucher_usage
            WHERE voucher_id IN (:voucherIds) AND usage_status IN ('held', 'used')
            """, nativeQuery = true)
    List<VoucherUsage> findOccupying(@Param("voucherIds") Collection<Long> voucherIds);

    boolean existsByRestoredFromRefundId(long refundId);

    /** At most one held/used row exists per Order (UX_voucher_usage_21). status is the lowercase DB code. */
    @Query(value = """
            SELECT * FROM dbo.voucher_usage WITH (UPDLOCK, HOLDLOCK)
            WHERE order_id = :orderId AND usage_status = :status
            """, nativeQuery = true)
    Optional<VoucherUsage> lockByOrder(@Param("orderId") long orderId, @Param("status") String status);
}
