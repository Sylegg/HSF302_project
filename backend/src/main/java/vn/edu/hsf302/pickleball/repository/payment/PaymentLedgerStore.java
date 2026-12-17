package vn.edu.hsf302.pickleball.repository.payment;

import java.math.BigDecimal;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.PayoutSummary;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Pickup;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * JDBC access to the money ledger (payment_attempt, financial_transaction, order_collection). Lock methods take
 * UPDLOCK/HOLDLOCK and must run inside the caller's transaction, after Booking locks and in the order
 * Order → attempt → financial transaction.
 */
@Repository
public class PaymentLedgerStore {
    private static final String ORDER_COLUMNS = """
            order_id, branch_id, booking_id, customer_account_id, order_kind, order_status, amount_due, currency
            """;
    private static final String ATTEMPT_COLUMNS = """
            payment_attempt_id, order_id, channel, requested_amount, request_reference, provider_attempt_reference,
            attempt_status, requested_at, resolved_at
            """;
    private static final String TRANSACTION_COLUMNS = """
            financial_transaction_id, payment_attempt_id, context_order_id, original_collection_id,
            approved_by_account_id, provider_scope, external_reference, flow_kind, requested_refund_amount,
            amount_observed, currency, verification_status, reconciliation_status, evidence_reference,
            recorded_at, approved_at, completed_at, refund_source, refund_reason,
            payout_method, payout_suffix, rejection_reason, processed_at, processed_by, payout_proof,
            conversion_reference, converted_at, converted_by
            """;

    private final JdbcTemplate sql;

    public PaymentLedgerStore(JdbcTemplate sql) {
        this.sql = sql;
    }

    public record OrderRow(long orderId, long branchId, Long bookingId, Long customerAccountId, String orderKind,
                           String orderStatus, BigDecimal amountDue, String currency) {
        public boolean principal() { return "principal".equals(orderKind) && bookingId != null; }
        public boolean awaitingCollection() { return "awaiting_collection".equals(orderStatus); }
    }

    public record AttemptRow(long attemptId, long orderId, String channel, BigDecimal requestedAmount,
                             String requestReference, String providerReference, String status, Instant requestedAt,
                             Instant resolvedAt) {}

    public record TransactionRow(long transactionId, Long attemptId, Long contextOrderId, Long originalCollectionId,
                                 Long approvedBy, String providerScope, String externalReference, String flowKind,
                                 BigDecimal requestedRefundAmount, BigDecimal amountObserved, String currency,
                                 String verificationStatus, String reconciliationStatus, String evidenceReference,
                                 Instant recordedAt, Instant approvedAt, Instant completedAt, String refundSource, String refundReason,
                                 PayoutSummary payout) {
        public boolean refund() { return "refund".equals(flowKind); }
        public boolean completed() { return completedAt != null; }
        public boolean rejected() { return "rejected".equals(verificationStatus); }
    }

    public record HoldState(String bookingStatus, String collectionMode, int heldCount, int expiredCount,
                            Instant holdExpiresAt) {
        public boolean onlineHoldValid() {
            return "held".equals(bookingStatus) && "online".equals(collectionMode) && heldCount > 0 && expiredCount == 0;
        }
    }

    // ------------------------------------------------------------------ orders

    public Optional<String> customerEmail(long orderId) {
        return sql.query("""
                SELECT a.email_normalized FROM dbo.orders o
                JOIN dbo.account a ON a.account_id = o.customer_account_id
                WHERE o.order_id = ? AND a.email_normalized IS NOT NULL AND a.email_normalized <> ''
                """, (row, index) -> row.getString(1), orderId).stream().findFirst();
    }

    /** Court type, add-on services and coach lines on the order, in a stable order. */
    public String serviceNames(long orderId) {
        var names = sql.query("""
                SELECT name FROM (
                    SELECT ct.name AS name, 1 AS sort_key
                    FROM dbo.orders o
                    JOIN dbo.booking b ON b.booking_id = o.booking_id
                    JOIN dbo.court_type ct ON ct.court_type_id = b.court_type_id
                    WHERE o.order_id = ?
                    UNION
                    SELECT s.name, 2
                    FROM dbo.order_item i
                    JOIN dbo.branch_service_offering bso
                      ON bso.branch_service_offering_id = i.branch_service_offering_id
                    JOIN dbo.service s ON s.service_id = bso.service_id
                    WHERE i.order_id = ?
                    UNION
                    SELECT N'Huấn luyện viên ' + c.name, 3
                    FROM dbo.order_item i
                    JOIN dbo.coach_reservation r ON r.coach_reservation_id = i.coach_reservation_id
                    JOIN dbo.coach c ON c.coach_id = r.coach_id
                    WHERE i.order_id = ?
                ) names ORDER BY sort_key, name
                """, (row, index) -> row.getString(1), orderId, orderId, orderId);
        return names.isEmpty() ? "Dịch vụ đã thanh toán" : String.join(", ", names);
    }

    public Optional<OrderRow> findOrder(long orderId) {
        return sql.query("SELECT " + ORDER_COLUMNS + " FROM dbo.orders WHERE order_id = ?", PaymentLedgerStore::order,
                orderId).stream().findFirst();
    }

    public Optional<OrderRow> lockOrder(long orderId) {
        return sql.query("SELECT " + ORDER_COLUMNS + " FROM dbo.orders WITH (UPDLOCK, HOLDLOCK) WHERE order_id = ?",
                PaymentLedgerStore::order, orderId).stream().findFirst();
    }

    public Optional<Long> principalOrderOfBooking(long bookingId) {
        return sql.queryForList("""
                SELECT order_id FROM dbo.orders WHERE booking_id = ? AND order_kind = 'principal'
                """, Long.class, bookingId).stream().findFirst();
    }

    public boolean hasCourtFee(long orderId) {
        return !sql.queryForList("""
                SELECT TOP 1 order_item_id FROM dbo.order_item
                WHERE order_id = ? AND item_kind = 'court_fee' AND fulfillment_status <> 'cancelled'
                """, Long.class, orderId).isEmpty();
    }

    public void adjustAmountDue(long orderId, BigDecimal delta) {
        sql.update("UPDATE dbo.orders SET amount_due = amount_due + ? WHERE order_id = ?", delta, orderId);
    }

    public void setAmountDue(long orderId, BigDecimal amount) {
        sql.update("UPDATE dbo.orders SET amount_due = ? WHERE order_id = ?", amount, orderId);
    }

    /** Sum of the Order lines that are not cancelled, i.e. the amount before any voucher discount. */
    public BigDecimal lineTotal(long orderId) {
        return sql.queryForObject("""
                SELECT COALESCE(SUM(line_amount), 0) FROM dbo.order_item
                WHERE order_id = ? AND fulfillment_status <> 'cancelled'
                """, BigDecimal.class, orderId);
    }

    public HoldState holdState(long bookingId, LocalDateTime nowUtc) {
        return sql.queryForObject("""
                SELECT b.booking_status, b.collection_mode,
                       (SELECT COUNT(*) FROM dbo.court_allocation a
                        WHERE a.booking_id = b.booking_id AND a.allocation_status = 'held') AS held_count,
                       (SELECT COUNT(*) FROM dbo.court_allocation a
                        WHERE a.booking_id = b.booking_id AND a.allocation_status = 'held'
                          AND a.hold_expires_at <= ?) AS expired_count,
                       (SELECT MIN(a.hold_expires_at) FROM dbo.court_allocation a
                        WHERE a.booking_id = b.booking_id AND a.allocation_status = 'held') AS hold_expires_at
                FROM dbo.booking b WHERE b.booking_id = ?
                """, (row, index) -> new HoldState(row.getString("booking_status"), row.getString("collection_mode"),
                row.getInt("held_count"), row.getInt("expired_count"), instant(row, "hold_expires_at")),
                nowUtc, bookingId);
    }

    public void allocateHeldCourts(long bookingId) {
        sql.update("""
                UPDATE dbo.court_allocation SET allocation_status = 'allocated', hold_expires_at = NULL
                WHERE booking_id = ? AND allocation_status = 'held'
                """, bookingId);
    }

    public Optional<String> bookingStatus(long bookingId) {
        return sql.queryForList("SELECT booking_status FROM dbo.booking WHERE booking_id = ?", String.class, bookingId)
                .stream().findFirst();
    }

    // ------------------------------------------------------------------ attempts

    public Optional<AttemptRow> findAttempt(long orderId, String requestReference) {
        return sql.query("SELECT " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt WHERE order_id = ? AND request_reference = ?
                """, PaymentLedgerStore::attempt, orderId, requestReference).stream().findFirst();
    }

    public Optional<AttemptRow> findAttemptByProviderReference(String providerReference) {
        return sql.query("SELECT " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt WHERE provider_attempt_reference = ?
                """, PaymentLedgerStore::attempt, providerReference).stream().findFirst();
    }

    public Optional<AttemptRow> lockAttempt(long attemptId) {
        return sql.query("SELECT " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt WITH (UPDLOCK, HOLDLOCK) WHERE payment_attempt_id = ?
                """, PaymentLedgerStore::attempt, attemptId).stream().findFirst();
    }

    public Optional<AttemptRow> findAttemptById(long attemptId) {
        return sql.query("SELECT " + ATTEMPT_COLUMNS + " FROM dbo.payment_attempt WHERE payment_attempt_id = ?",
                PaymentLedgerStore::attempt, attemptId).stream().findFirst();
    }

    public Optional<AttemptRow> latestAttempt(long orderId) {
        return sql.query("SELECT TOP 1 " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt WHERE order_id = ? ORDER BY requested_at DESC, payment_attempt_id DESC
                """, PaymentLedgerStore::attempt, orderId).stream().findFirst();
    }

    public boolean hasPendingAttempt(long orderId) {
        return !sql.queryForList("""
                SELECT TOP 1 payment_attempt_id FROM dbo.payment_attempt
                WHERE order_id = ? AND attempt_status = 'pending'
                """, Long.class, orderId).isEmpty();
    }

    public Optional<AttemptRow> findLivePendingOnlineAttempt(long orderId, LocalDateTime requestedAfterUtc) {
        return sql.query("SELECT TOP 1 " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt
                WHERE order_id = ? AND channel = 'online' AND attempt_status = 'pending' AND requested_at > ?
                ORDER BY requested_at DESC, payment_attempt_id DESC
                """, PaymentLedgerStore::attempt, orderId, requestedAfterUtc).stream().findFirst();
    }

    /** Pending online attempts requested inside [after, before], newest first so fresh payments are never starved. */
    public List<AttemptRow> pendingOnlineAttempts(LocalDateTime requestedAfterUtc, LocalDateTime requestedBeforeUtc,
                                                  int limit) {
        return sql.query("SELECT TOP (?) " + ATTEMPT_COLUMNS + """
                 FROM dbo.payment_attempt
                WHERE channel = 'online' AND attempt_status = 'pending' AND provider_attempt_reference IS NOT NULL
                  AND requested_at >= ? AND requested_at <= ?
                ORDER BY requested_at DESC, payment_attempt_id DESC
                """, PaymentLedgerStore::attempt, limit, requestedAfterUtc, requestedBeforeUtc);
    }

    public long insertAttempt(long orderId, String channel, BigDecimal amount, String requestReference, String status) {
        return sql.queryForObject("""
                INSERT dbo.payment_attempt (order_id, channel, requested_amount, request_reference, attempt_status,
                                            requested_at, resolved_at)
                OUTPUT INSERTED.payment_attempt_id
                VALUES (?, ?, ?, ?, ?, CONVERT(datetime2(3), SYSUTCDATETIME()),
                        CASE WHEN ? = 'pending' THEN NULL ELSE CONVERT(datetime2(3), SYSUTCDATETIME()) END)
                """, Long.class, orderId, channel, amount, requestReference, status, status);
    }

    public void setProviderReference(long attemptId, String providerReference) {
        sql.update("UPDATE dbo.payment_attempt SET provider_attempt_reference = ? WHERE payment_attempt_id = ?",
                providerReference, attemptId);
    }

    /** Moves an unresolved attempt (pending or reconciliation) to its final status. */
    public boolean resolveAttempt(long attemptId, String status) {
        return sql.update("""
                UPDATE dbo.payment_attempt SET attempt_status = ?, resolved_at = CONVERT(datetime2(3), SYSUTCDATETIME())
                WHERE payment_attempt_id = ? AND attempt_status IN ('pending', 'reconciliation')
                """, status, attemptId) > 0;
    }

    /** Money that arrives for an attempt already marked failed is evidence for reconciliation, not a credit. */
    public void markAttemptReconciliation(long attemptId) {
        sql.update("""
                UPDATE dbo.payment_attempt SET attempt_status = 'reconciliation',
                       resolved_at = CONVERT(datetime2(3), SYSUTCDATETIME())
                WHERE payment_attempt_id = ? AND attempt_status IN ('pending', 'failed', 'reconciliation')
                """, attemptId);
    }

    // ------------------------------------------------------------------ receipts and collections

    public Optional<Long> collectionOf(long orderId) {
        return sql.queryForList("SELECT financial_transaction_id FROM dbo.order_collection WHERE order_id = ?",
                Long.class, orderId).stream().findFirst();
    }

    public Optional<Long> orderOfCollection(long receiptId) {
        return sql.queryForList("SELECT order_id FROM dbo.order_collection WHERE financial_transaction_id = ?",
                Long.class, receiptId).stream().findFirst();
    }

    /**
     * Range-locks (provider_scope, external_reference) on IX_financial_transaction_35 so two concurrent notices
     * for the same provider transaction cannot both insert a receipt.
     */
    public boolean externalReferenceRecorded(String providerScope, String externalReference) {
        return !sql.queryForList("""
                SELECT TOP 1 financial_transaction_id FROM dbo.financial_transaction WITH (UPDLOCK, HOLDLOCK)
                WHERE provider_scope = ? AND external_reference = ? AND flow_kind = 'receipt'
                """, Long.class, providerScope, externalReference).isEmpty();
    }

    public Optional<TransactionRow> receiptOfAttempt(long attemptId) {
        return sql.query("SELECT TOP 1 " + TRANSACTION_COLUMNS + """
                 FROM dbo.financial_transaction WHERE payment_attempt_id = ? AND flow_kind = 'receipt'
                ORDER BY financial_transaction_id
                """, PaymentLedgerStore::transaction, attemptId).stream().findFirst();
    }

    public long insertReceipt(Long attemptId, Long contextOrderId, String providerScope, String externalReference,
                              BigDecimal amount, String currency, String verification, String reconciliation,
                              String evidence, Instant occurredAt) {
        return sql.queryForObject("""
                INSERT dbo.financial_transaction (payment_attempt_id, context_order_id, provider_scope,
                    external_reference, flow_kind, amount_observed, currency, verification_status,
                    reconciliation_status, evidence_reference, occurred_at, recorded_at)
                OUTPUT INSERTED.financial_transaction_id
                VALUES (?, ?, ?, ?, 'receipt', ?, ?, ?, ?, ?, ?, CONVERT(datetime2(3), SYSUTCDATETIME()))
                """, Long.class, attemptId, contextOrderId, providerScope, externalReference, amount, currency,
                verification, reconciliation, evidence, utc(occurredAt));
    }

    /**
     * Promotes the unverified ZaloPay receipt created before order_url. Only that open hold matches, so a credited
     * receipt is never rewritten.
     */
    public boolean finalizeOpenZaloPayReceipt(long transactionId, String externalReference, BigDecimal amount,
                                              String currency, String verification, String reconciliation,
                                              String evidence, Instant occurredAt) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET external_reference = ?, amount_observed = ?, currency = ?, verification_status = ?,
                    reconciliation_status = ?, evidence_reference = ?, occurred_at = ?
                WHERE financial_transaction_id = ? AND flow_kind = 'receipt' AND provider_scope = 'zalopay'
                  AND verification_status = 'unverified' AND external_reference IS NULL
                  AND reconciliation_status = 'not_required'
                """, externalReference, amount, currency, verification, reconciliation, evidence, utc(occurredAt),
                transactionId) > 0;
    }

    public void insertCollection(long orderId, long receiptId) {
        sql.update("""
                INSERT dbo.order_collection (order_id, financial_transaction_id, credited_at)
                VALUES (?, ?, CONVERT(datetime2(3), SYSUTCDATETIME()))
                """, orderId, receiptId);
    }

    public void markReconciliation(long transactionId, String verification, String reconciliation) {
        sql.update("""
                UPDATE dbo.financial_transaction SET verification_status = ?, reconciliation_status = ?
                WHERE financial_transaction_id = ? AND flow_kind='receipt' AND reconciliation_status='pending'
                """, verification, reconciliation, transactionId);
    }

    // ------------------------------------------------------------------ financial transactions and refunds

    public Optional<TransactionRow> findTransaction(long transactionId) {
        return sql.query("SELECT " + TRANSACTION_COLUMNS + " FROM dbo.financial_transaction WHERE financial_transaction_id = ?",
                PaymentLedgerStore::transaction, transactionId).stream().findFirst();
    }

    public Optional<TransactionRow> lockTransaction(long transactionId) {
        return sql.query("SELECT " + TRANSACTION_COLUMNS + """
                 FROM dbo.financial_transaction WITH (UPDLOCK, HOLDLOCK) WHERE financial_transaction_id = ?
                """, PaymentLedgerStore::transaction, transactionId).stream().findFirst();
    }

    /** Amount already promised back on a receipt: completed refunds at their observed amount, open ones as requested. */
    public BigDecimal committedRefunds(long receiptId) {
        return sql.queryForObject("""
                SELECT COALESCE(SUM(CASE WHEN completed_at IS NOT NULL THEN amount_observed
                                         ELSE requested_refund_amount END), 0)
                FROM dbo.financial_transaction
                WHERE original_collection_id = ? AND flow_kind = 'refund'
                  AND (verification_status <> 'rejected' OR reconciliation_status = 'pending')
                """, BigDecimal.class, receiptId);
    }

    public BigDecimal completedRefunds(long receiptId) {
        return sql.queryForObject("""
                SELECT COALESCE(SUM(amount_observed), 0) FROM dbo.financial_transaction
                WHERE original_collection_id = ? AND flow_kind = 'refund' AND completed_at IS NOT NULL
                  AND verification_status = 'verified'
                """, BigDecimal.class, receiptId);
    }

    /** Refunds on a receipt that are neither completed nor rejected. */
    public int openRefunds(long receiptId) {
        Integer value = sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.financial_transaction
                WHERE original_collection_id = ? AND flow_kind = 'refund' AND completed_at IS NULL
                  AND (verification_status <> 'rejected' OR reconciliation_status = 'pending')
                """, Integer.class, receiptId);
        return value == null ? 0 : value;
    }

    public List<TransactionRow> refundsForOrder(long orderId) {
        return sql.query("SELECT " + TRANSACTION_COLUMNS + """
                 FROM dbo.financial_transaction WHERE context_order_id = ? AND flow_kind = 'refund'
                 ORDER BY financial_transaction_id DESC
                """, PaymentLedgerStore::transaction, orderId);
    }

    public long insertRefund(long receiptId, long orderId, BigDecimal requestedAmount, String currency,
                             String source, String reason) {
        return sql.queryForObject("""
                INSERT dbo.financial_transaction (context_order_id, original_collection_id, flow_kind,
                    requested_refund_amount, currency, verification_status, reconciliation_status, recorded_at,
                    refund_source, refund_reason, payout_method)
                OUTPUT INSERTED.financial_transaction_id
                VALUES (?, ?, 'refund', ?, ?, 'unverified', 'not_required', CONVERT(datetime2(3), SYSUTCDATETIME()), ?, ?, 'cash')
                """, Long.class, orderId, receiptId, requestedAmount, currency, source, reason);
    }

    /** A ZaloPay collection is refunded by the gateway, not by a cash or transfer payout. */
    public boolean assignZaloPayRefund(long refundId) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET payout_method = 'legacy_gateway', provider_scope = 'zalopay'
                WHERE financial_transaction_id = ? AND flow_kind = 'refund'
                  AND payout_method = 'cash' AND provider_scope IS NULL
                  AND approved_at IS NULL AND completed_at IS NULL AND verification_status <> 'rejected'
                """, refundId) == 1;
    }

    public boolean rejectUnsentZaloPay(long refundId, long actorId, String reason) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET processed_by = ?, processed_at = CONVERT(datetime2(3), SYSUTCDATETIME()),
                    rejection_reason = ?, verification_status = 'rejected', reconciliation_status = 'reconciled'
                WHERE financial_transaction_id = ? AND flow_kind = 'refund'
                  AND payout_method = 'legacy_gateway' AND provider_scope = 'zalopay'
                  AND evidence_reference IS NULL AND approved_at IS NULL AND completed_at IS NULL
                  AND verification_status <> 'rejected'
                """, actorId, reason, refundId) == 1;
    }

    public boolean rememberZaloPayRefund(long refundId, String evidence) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET evidence_reference = ?
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND completed_at IS NULL
                  AND payout_method = 'legacy_gateway' AND provider_scope = 'zalopay'
                  AND (evidence_reference IS NULL OR evidence_reference = ?)
                """, evidence, refundId, evidence) == 1;
    }

    public Pickup pickup(long branchId, boolean enabled) {
        return sql.queryForObject("SELECT name,address FROM dbo.branch WHERE branch_id=?",
                (r,i) -> new Pickup(r.getString(1), r.getString(2), enabled), branchId);
    }

    public boolean setPayout(long id, String method, byte[] recipient, String suffix) {
        return sql.update("""
                UPDATE dbo.financial_transaction SET payout_method=?, payout_recipient=CONVERT(VARBINARY(1024), ?), payout_suffix=?
                WHERE financial_transaction_id=? AND flow_kind='refund' AND payout_method IN ('cash','transfer')
                AND approved_at IS NULL AND completed_at IS NULL AND verification_status <> 'rejected'
                """, method, recipient, suffix, id) == 1;
    }

    public boolean convertLegacy(long id, long actor, String reference, String method, byte[] recipient, String suffix) {
        return sql.update("""
                UPDATE dbo.financial_transaction SET payout_method=?, payout_recipient=CONVERT(VARBINARY(1024), ?),
                  payout_suffix=?, conversion_reference=?, converted_at=SYSUTCDATETIME(), converted_by=?,
                  previous_gateway_evidence=evidence_reference, reconciliation_status='reconciled'
                WHERE financial_transaction_id=? AND flow_kind='refund' AND payout_method='legacy_gateway'
                  AND verification_status='unverified' AND reconciliation_status='pending'
                  AND completed_at IS NULL AND processed_at IS NULL AND approved_at IS NOT NULL
                  AND converted_at IS NULL AND amount_observed IS NULL AND external_reference IS NULL
                """, method, recipient, suffix, reference, actor, id) == 1;
    }

    public byte[] recipient(long id) {
        return sql.queryForObject("""
                SELECT payout_recipient FROM dbo.financial_transaction
                WHERE financial_transaction_id=? AND payout_method='transfer'
                """, byte[].class, id);
    }

    public boolean recordOperator(long id, long actor, String proof, String rejection) {
        return sql.update("""
                UPDATE dbo.financial_transaction SET processed_by=?, processed_at=SYSUTCDATETIME(),
                  payout_proof=?, rejection_reason=?
                WHERE financial_transaction_id=? AND flow_kind='refund' AND processed_at IS NULL
                  AND completed_at IS NULL AND verification_status <> 'rejected' AND payout_method IN ('cash','transfer')
                """, actor, proof, rejection, id) == 1;
    }

    public boolean approveRefund(long refundId, long adminAccountId) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET approved_by_account_id = ?, approved_at = CONVERT(datetime2(3), SYSUTCDATETIME())
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND approved_at IS NULL
                  AND verification_status <> 'rejected'
                """, adminAccountId, refundId) > 0;
    }

    public boolean completeRefund(long refundId, BigDecimal amount, String evidence, String providerScope,
                                  String externalReference) {
        return sql.update("""
                UPDATE dbo.financial_transaction
                SET amount_observed = ?, evidence_reference = ?, provider_scope = COALESCE(?, provider_scope),
                    external_reference = COALESCE(?, external_reference), verification_status = 'verified',
                    reconciliation_status = 'not_required',
                    occurred_at = CONVERT(datetime2(3), SYSUTCDATETIME()),
                    completed_at = CONVERT(datetime2(3), SYSUTCDATETIME())
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND completed_at IS NULL
                  AND approved_at IS NOT NULL
                """, amount, evidence, providerScope, externalReference, refundId) > 0;
    }

    public void markRefundRejected(long refundId, String evidence) {
        sql.update("""
                UPDATE dbo.financial_transaction
                SET verification_status = 'rejected', reconciliation_status = 'reconciled',
                    evidence_reference = COALESCE(?, evidence_reference)
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND completed_at IS NULL
                """, evidence, refundId);
    }

    public void markRefundPendingReconciliation(long refundId, String evidence) {
        sql.update("""
                UPDATE dbo.financial_transaction
                SET reconciliation_status = 'pending', evidence_reference = COALESCE(?, evidence_reference)
                WHERE financial_transaction_id = ? AND flow_kind = 'refund' AND completed_at IS NULL
                """, evidence, refundId);
    }

    public List<TransactionRow> refunds(int page, int size) {
        return sql.query("SELECT " + TRANSACTION_COLUMNS + """
                 FROM dbo.financial_transaction WHERE flow_kind = 'refund'
                ORDER BY recorded_at DESC, financial_transaction_id DESC
                OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
                """, PaymentLedgerStore::transaction, page * size, size);
    }

    public long countRefunds() {
        return sql.queryForObject("SELECT COUNT(*) FROM dbo.financial_transaction WHERE flow_kind = 'refund'", Long.class);
    }

    public List<TransactionRow> refundsForBranch(long branchId, int page, int size) {
        return sql.query("SELECT " + prefixedTransactions() + """
                 FROM dbo.financial_transaction f
                 JOIN dbo.orders o ON o.order_id = f.context_order_id
                 WHERE f.flow_kind = 'refund' AND o.branch_id = ?
                 ORDER BY f.recorded_at DESC, f.financial_transaction_id DESC
                 OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
                """, PaymentLedgerStore::transaction, branchId, page * size, size);
    }

    public long countRefundsForBranch(long branchId) {
        return sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.financial_transaction f
                JOIN dbo.orders o ON o.order_id = f.context_order_id
                WHERE f.flow_kind = 'refund' AND o.branch_id = ?
                """, Long.class, branchId);
    }

    private static String prefixedTransactions() {
        return java.util.Arrays.stream(TRANSACTION_COLUMNS.split(","))
                .map(column -> "f." + column.strip())
                .reduce((left, right) -> left + ", " + right)
                .orElseThrow();
    }

    public LocalDateTime nowUtc() {
        return sql.queryForObject("SELECT CONVERT(datetime2(3), SYSUTCDATETIME())",
                (row, index) -> row.getTimestamp(1).toLocalDateTime());
    }

    // ------------------------------------------------------------------ mapping

    private static OrderRow order(ResultSet row, int index) throws SQLException {
        return new OrderRow(row.getLong("order_id"), row.getLong("branch_id"), row.getObject("booking_id", Long.class),
                row.getObject("customer_account_id", Long.class), row.getString("order_kind"),
                row.getString("order_status"), row.getBigDecimal("amount_due"), row.getString("currency").trim());
    }

    private static AttemptRow attempt(ResultSet row, int index) throws SQLException {
        return new AttemptRow(row.getLong("payment_attempt_id"), row.getLong("order_id"), row.getString("channel"),
                row.getBigDecimal("requested_amount"), row.getString("request_reference"),
                row.getString("provider_attempt_reference"), row.getString("attempt_status"),
                instant(row, "requested_at"), instant(row, "resolved_at"));
    }

    private static TransactionRow transaction(ResultSet row, int index) throws SQLException {
        return new TransactionRow(row.getLong("financial_transaction_id"), row.getObject("payment_attempt_id", Long.class),
                row.getObject("context_order_id", Long.class), row.getObject("original_collection_id", Long.class),
                row.getObject("approved_by_account_id", Long.class), row.getString("provider_scope"),
                row.getString("external_reference"), row.getString("flow_kind"),
                row.getBigDecimal("requested_refund_amount"), row.getBigDecimal("amount_observed"),
                row.getString("currency").trim(), row.getString("verification_status"),
                row.getString("reconciliation_status"), row.getString("evidence_reference"),
                instant(row, "recorded_at"), instant(row, "approved_at"), instant(row, "completed_at"),
                row.getString("refund_source"), row.getString("refund_reason"),
                new PayoutSummary(row.getString("payout_method"), row.getString("payout_suffix"),
                        row.getString("rejection_reason"), instant(row, "processed_at"),
                        row.getObject("processed_by", Long.class), row.getString("payout_proof"),
                        instant(row, "approved_at"), row.getObject("approved_by_account_id", Long.class),
                        row.getString("conversion_reference"), instant(row, "converted_at"), row.getObject("converted_by", Long.class)));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        Timestamp value = row.getTimestamp(column);
        return value == null ? null : value.toLocalDateTime().toInstant(ZoneOffset.UTC);
    }

    private static LocalDateTime utc(Instant instant) {
        return instant == null ? null : LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
