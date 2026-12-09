package vn.edu.hsf302.pickleball.loyalty.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.loyalty.entity.Voucher;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {

    // Chống đổi điểm trùng: tra theo (khách, UUID yêu cầu) TRƯỚC khi trừ điểm
    Optional<Voucher> findByCustomerAccountIdAndRedemptionRequestId(
            Long customerAccountId, UUID redemptionRequestId);

    // Danh sách voucher của khách
    List<Voucher> findByCustomerAccountIdOrderByIssuedAtDesc(Long customerAccountId);
}