package vn.edu.hsf302.pickleball.payment.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.payment.entity.FinancialTransaction;
import vn.edu.hsf302.pickleball.payment.entity.enums.FlowKind;
import vn.edu.hsf302.pickleball.payment.entity.enums.ReconciliationStatus;

public interface FinancialTransactionRepository extends JpaRepository<FinancialTransaction, Long> {

    // Danh sách đối soát, sắp xếp ổn định theo recorded_at rồi id (mục listReconciliation)
    Page<FinancialTransaction> findByReconciliationStatusOrderByRecordedAtAscIdAsc(
            ReconciliationStatus status, Pageable pageable);

    // Các giao dịch hoàn của một khoản thu, dùng để kiểm "trần hoàn tiền"
    List<FinancialTransaction> findByOriginalCollectionIdAndFlowKind(
            Long originalCollectionId, FlowKind flowKind);

    // Tìm theo mã tham chiếu của nhà cung cấp, tránh ghi trùng khi callback gửi lại
    Optional<FinancialTransaction> findByProviderScopeAndExternalReference(
            String providerScope, String externalReference);
}