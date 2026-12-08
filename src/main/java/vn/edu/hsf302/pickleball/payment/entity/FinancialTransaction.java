package vn.edu.hsf302.pickleball.payment.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.Instant;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Nationalized;
import org.hibernate.type.SqlTypes;
import vn.edu.hsf302.pickleball.payment.entity.enums.*;
@Entity
@Table(name = "financial_transaction")
@Getter @Setter @NoArgsConstructor
public class FinancialTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "financial_transaction_id")
    private Long id;

    @Column(name = "payment_attempt_id")
    private Long paymentAttemptId;

    @Column(name = "context_order_id")
    private Long contextOrderId;

    @Column(name = "original_collection_id")
    private Long originalCollectionId;        // chỉ refund mới có

    @Column(name = "approved_by_account_id")
    private Long approvedByAccountId;

    @Column(name = "provider_scope", length = 64)
    @Nationalized
    private String providerScope;

    @Column(name = "external_reference", length = 200)
    @Nationalized
    private String externalReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "flow_kind", nullable = false, length = 32)
    private FlowKind flowKind;

    @Column(name = "requested_refund_amount", precision = 19, scale = 4)
    private BigDecimal requestedRefundAmount; // chỉ refund mới có

    @Column(name = "amount_observed", precision = 19, scale = 4)
    private BigDecimal amountObserved;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "VND";

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 32)
    private VerificationStatus verificationStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "reconciliation_status", nullable = false, length = 32)
    private ReconciliationStatus reconciliationStatus;

    @Column(name = "evidence_reference", length = 500)
    @Nationalized
    private String evidenceReference;

    @Column(name = "occurred_at")
    private Instant occurredAt;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "completed_at")
    private Instant completedAt;
}