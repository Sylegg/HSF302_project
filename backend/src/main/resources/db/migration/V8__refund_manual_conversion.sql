ALTER TABLE dbo.financial_transaction ADD
    conversion_reference NVARCHAR(160) NULL,
    converted_at DATETIME2(3) NULL,
    converted_by BIGINT NULL REFERENCES dbo.account(account_id),
    previous_gateway_evidence NVARCHAR(500) NULL;
GO
ALTER TABLE dbo.financial_transaction ADD CONSTRAINT CK_manual_conversion CHECK (
    (converted_at IS NULL AND converted_by IS NULL AND conversion_reference IS NULL) OR
    (converted_at IS NOT NULL AND converted_by IS NOT NULL AND conversion_reference IS NOT NULL
     AND flow_kind='refund' AND approved_at IS NOT NULL AND payout_method IN ('cash','transfer')));
