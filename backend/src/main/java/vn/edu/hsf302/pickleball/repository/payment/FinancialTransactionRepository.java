package vn.edu.hsf302.pickleball.repository.payment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.payment.FinancialTransaction;
import vn.edu.hsf302.pickleball.entity.payment.ReconciliationStatus;

public interface FinancialTransactionRepository extends JpaRepository<FinancialTransaction, Long> {
    Page<FinancialTransaction> findByReconciliationStatus(ReconciliationStatus status, Pageable pageable);
}
