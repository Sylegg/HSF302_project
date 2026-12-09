package vn.edu.hsf302.pickleball.loyalty.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.loyalty.entity.PointTransaction;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.PointKind;

public interface PointTransactionRepository extends JpaRepository<PointTransaction, Long> {

    // Số dư điểm = SUM(point_delta). Bảng không có cột số dư (mục 3.5)
    @Query("""
           select coalesce(sum(p.pointDelta), 0)
           from PointTransaction p
           where p.customerAccountId = :customerAccountId
           """)
    long sumBalance(@Param("customerAccountId") Long customerAccountId);

    // Sổ điểm của khách, mới nhất trước
    Page<PointTransaction> findByCustomerAccountIdOrderByRecordedAtDescIdDesc(
            Long customerAccountId, Pageable pageable);

    // Kiểm tra đã cộng điểm cho Order này chưa, tránh cộng hai lần
    boolean existsBySourceOrderIdAndPointKind(Long sourceOrderId, PointKind pointKind);
}