package vn.edu.hsf302.pickleball.payment.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.payment.entity.OrderCollection;

// Khóa chính chính là order_id, nên findById(orderId) / existsById(orderId) là đủ
public interface OrderCollectionRepository extends JpaRepository<OrderCollection, Long> {

    Optional<OrderCollection> findByFinancialTransactionId(Long financialTransactionId);
}