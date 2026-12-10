package vn.edu.hsf302.pickleball.repository.loyalty;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.loyalty.PointTransaction;

public interface PointTransactionRepository extends JpaRepository<PointTransaction, Long> {
    @Query("select coalesce(sum(p.pointDelta), 0) from PointTransaction p where p.customerAccountId = :customerId")
    long sumBalance(@Param("customerId") long customerAccountId);

    List<PointTransaction> findByCustomerAccountIdOrderByRecordedAtDescIdDesc(long customerAccountId);
}
