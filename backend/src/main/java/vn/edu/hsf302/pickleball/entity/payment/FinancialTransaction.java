package vn.edu.hsf302.pickleball.entity.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Row of dbo.financial_transaction: a receipt or a refund. A refund always points at the original receipt through
 * original_collection_id. Receipts and order_collection rows are never edited or deleted after they are credited.
 */
@Entity
@Table(name = "financial_transaction")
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
    private Long originalCollectionId;

    @Column(name = "approved_by_account_id")
    private Long approvedByAccountId;

    @Column(name = "provider_scope", length = 64, columnDefinition = "nvarchar(64)")
    private String providerScope;

    @Column(name = "external_reference", length = 200, columnDefinition = "nvarchar(200)")
    private String externalReference;

    @Convert(converter = FlowKind.Converter.class)
    @Column(name = "flow_kind", nullable = false, length = 32)
    private FlowKind flowKind;

    @Column(name = "requested_refund_amount", precision = 19, scale = 4)
    private BigDecimal requestedRefundAmount;

    @Column(name = "amount_observed", precision = 19, scale = 4)
    private BigDecimal amountObserved;

    @Column(name = "currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String currency;

    @Convert(converter = VerificationStatus.Converter.class)
    @Column(name = "verification_status", nullable = false, length = 32)
    private VerificationStatus verificationStatus;

    @Convert(converter = ReconciliationStatus.Converter.class)
    @Column(name = "reconciliation_status", nullable = false, length = 32)
    private ReconciliationStatus reconciliationStatus;

    @Column(name = "evidence_reference", length = 500, columnDefinition = "nvarchar(500)")
    private String evidenceReference;

    @Column(name = "occurred_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant occurredAt;

    @Column(name = "recorded_at", nullable = false)
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant recordedAt;

    @Column(name = "approved_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant approvedAt;

    @Column(name = "completed_at")
    @JdbcTypeCode(SqlTypes.TIMESTAMP)
    private Instant completedAt;

    protected FinancialTransaction() {}

    public boolean isCompletedRefund() { return flowKind == FlowKind.REFUND && completedAt != null; }

    public Long getId() { return id; }
    public Long getPaymentAttemptId() { return paymentAttemptId; }
    public Long getContextOrderId() { return contextOrderId; }
    public Long getOriginalCollectionId() { return originalCollectionId; }
    public Long getApprovedByAccountId() { return approvedByAccountId; }
    public String getProviderScope() { return providerScope; }
    public String getExternalReference() { return externalReference; }
    public FlowKind getFlowKind() { return flowKind; }
    public BigDecimal getRequestedRefundAmount() { return requestedRefundAmount; }
    public BigDecimal getAmountObserved() { return amountObserved; }
    public String getCurrency() { return currency == null ? null : currency.trim(); }
    public VerificationStatus getVerificationStatus() { return verificationStatus; }
    public ReconciliationStatus getReconciliationStatus() { return reconciliationStatus; }
    public String getEvidenceReference() { return evidenceReference; }
    public Instant getOccurredAt() { return occurredAt; }
    public Instant getRecordedAt() { return recordedAt; }
    public Instant getApprovedAt() { return approvedAt; }
    public Instant getCompletedAt() { return completedAt; }

    @Override
    public boolean equals(Object other) {
        return this == other || (other instanceof FinancialTransaction transaction && id != null && id.equals(transaction.id));
    }

    @Override
    public int hashCode() { return Objects.hashCode(id); }
}
