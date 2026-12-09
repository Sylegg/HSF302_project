package vn.edu.hsf302.pickleball.loyalty.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.loyalty.entity.VoucherUsage;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.UsageStatus;

public interface VoucherUsageRepository extends JpaRepository<VoucherUsage, Long> {

    // Lịch sử giữ/dùng của một voucher, dùng để suy ra trạng thái voucher (mục 3.7)
    List<VoucherUsage> findByVoucherId(Long voucherId);

    // Voucher đang được giữ hoặc đã dùng trên một Order
    List<VoucherUsage> findByOrderIdAndUsageStatus(Long orderId, UsageStatus usageStatus);
}