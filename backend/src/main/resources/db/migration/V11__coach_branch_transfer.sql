CREATE TABLE dbo.coach_branch_transfer (
    transfer_id bigint IDENTITY PRIMARY KEY,
    coach_id bigint NOT NULL REFERENCES dbo.coach(coach_id),
    from_branch_id bigint NOT NULL REFERENCES dbo.branch(branch_id),
    to_branch_id bigint NOT NULL REFERENCES dbo.branch(branch_id),
    transferred_by bigint NOT NULL REFERENCES dbo.account(account_id),
    transferred_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_coach_branch_transfer_distinct CHECK (from_branch_id <> to_branch_id)
);
CREATE INDEX IX_coach_branch_transfer_history ON dbo.coach_branch_transfer(coach_id,transfer_id DESC);
