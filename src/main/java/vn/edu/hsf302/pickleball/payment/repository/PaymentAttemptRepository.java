package vn.edu.hsf302.pickleball.payment.repository;

import java.util.Collection;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.payment.entity.PaymentAttempt;
import vn.edu.hsf302.pickleball.payment.entity.enums.AttemptStatus;

public interface PaymentAttemptRepository extends JpaRepository<PaymentAttempt, Long> {

    // Chống gửi trùng: cùng Order + cùng requestReference thì trả lại lần thử cũ
    Optional<PaymentAttempt> findByOrderIdAndRequestReference(Long orderId, String requestReference);

    // Tìm lần thử đang chờ (pending / reconciliation) của Order.
    // File quy định mỗi Order tối đa một lần như vậy (mục 3.2)
    Optional<PaymentAttempt> findFirstByOrderIdAndStatusIn(Long orderId, Collection<AttemptStatus> statuses);
}