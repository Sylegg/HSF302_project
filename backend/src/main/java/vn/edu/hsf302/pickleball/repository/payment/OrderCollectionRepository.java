package vn.edu.hsf302.pickleball.repository.payment;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.payment.OrderCollection;

public interface OrderCollectionRepository extends JpaRepository<OrderCollection, Long> {
    Optional<OrderCollection> findByFinancialTransactionId(long financialTransactionId);
}
