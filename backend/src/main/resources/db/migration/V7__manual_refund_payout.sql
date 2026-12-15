ALTER TABLE dbo.branch ADD address NVARCHAR(300) NULL;
ALTER TABLE dbo.financial_transaction ADD
    payout_method VARCHAR(16) NULL,
    payout_recipient VARBINARY(1024) NULL,
    payout_suffix VARCHAR(4) NULL,
    processed_by BIGINT NULL REFERENCES dbo.account(account_id),
    processed_at DATETIME2(3) NULL,
    rejection_reason NVARCHAR(500) NULL,
    payout_proof NVARCHAR(160) NULL;
GO
-- Never treat an approved online refund from the previous release as payable cash.
UPDATE f SET payout_method = CASE
    WHEN f.approved_at IS NOT NULL AND (r.provider_scope IS NOT NULL OR r.payment_attempt_id IS NOT NULL AND a.channel='online')
        THEN 'legacy_gateway'
    ELSE 'cash' END
FROM dbo.financial_transaction f
JOIN dbo.financial_transaction r ON r.financial_transaction_id=f.original_collection_id
LEFT JOIN dbo.payment_attempt a ON a.payment_attempt_id=r.payment_attempt_id
WHERE f.flow_kind='refund';
ALTER TABLE dbo.financial_transaction ADD CONSTRAINT CK_payout_method CHECK (
    (flow_kind='receipt' AND payout_method IS NULL) OR
    (flow_kind='refund' AND payout_method IS NOT NULL AND payout_method IN ('cash','transfer','legacy_gateway')));
ALTER TABLE dbo.financial_transaction ADD CONSTRAINT CK_payout_recipient CHECK (
    (payout_method='transfer' AND payout_recipient IS NOT NULL AND payout_suffix IS NOT NULL) OR
    (ISNULL(payout_method,'') <> 'transfer' AND payout_recipient IS NULL AND payout_suffix IS NULL));
CREATE UNIQUE INDEX UX_payout_proof ON dbo.financial_transaction(payout_method,payout_proof)
    WHERE payout_proof IS NOT NULL;
