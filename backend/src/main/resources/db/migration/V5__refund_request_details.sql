ALTER TABLE dbo.financial_transaction ADD
    refund_source VARCHAR(16) NULL,
    refund_reason NVARCHAR(1000) NULL;
GO
ALTER TABLE dbo.financial_transaction ADD CONSTRAINT CK_refund_source
    CHECK (refund_source IS NULL OR (flow_kind = 'refund' AND refund_source IN ('customer','booking','admin')));
