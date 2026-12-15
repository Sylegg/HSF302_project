package vn.edu.hsf302.pickleball.repository.payment;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.payment.PaymentAttempt;

public interface PaymentAttemptRepository extends JpaRepository<PaymentAttempt, Long> {
    boolean existsByOrderId(long orderId);
    Optional<PaymentAttempt> findByOrderIdAndRequestReference(long orderId, String requestReference);
}
