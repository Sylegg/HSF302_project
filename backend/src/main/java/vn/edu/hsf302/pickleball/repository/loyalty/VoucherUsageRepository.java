package vn.edu.hsf302.pickleball.repository.loyalty;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;

public interface VoucherUsageRepository extends JpaRepository<VoucherUsage, Long> {
    List<VoucherUsage> findByVoucherIdInAndStatusIn(Collection<Long> voucherIds, Collection<UsageStatus> statuses);

    boolean existsByRestoredFromRefundId(long refundId);

    /** At most one held/used row exists per Order (UX_voucher_usage_21). status is the lowercase DB code. */
    @Query(value = """
            SELECT * FROM dbo.voucher_usage WITH (UPDLOCK, HOLDLOCK)
            WHERE order_id = :orderId AND usage_status = :status
            """, nativeQuery = true)
    Optional<VoucherUsage> lockByOrder(@Param("orderId") long orderId, @Param("status") String status);
}
