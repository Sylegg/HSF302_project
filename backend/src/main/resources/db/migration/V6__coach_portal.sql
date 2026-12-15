ALTER TABLE dbo.account ADD coach_id BIGINT NULL;
ALTER TABLE dbo.coach ADD avatar_png VARBINARY(MAX) NULL, bio NVARCHAR(1000) NULL,
    experience_years SMALLINT NULL, specialization NVARCHAR(160) NULL;
GO
ALTER TABLE dbo.account DROP CONSTRAINT CK_account_role, CK_account_role_branch;
ALTER TABLE dbo.account WITH CHECK ADD CONSTRAINT FK_account_coach FOREIGN KEY (coach_id) REFERENCES dbo.coach(coach_id),
    CONSTRAINT CK_account_role CHECK (role IN ('customer','staff','admin','coach')),
    CONSTRAINT CK_account_role_branch CHECK (
        (role='coach' AND coach_id IS NOT NULL AND staff_branch_id IS NULL) OR
        (role='staff' AND coach_id IS NULL AND staff_branch_id IS NOT NULL) OR
        (role IN ('admin','customer') AND coach_id IS NULL AND staff_branch_id IS NULL));
CREATE UNIQUE INDEX UX_account_coach ON dbo.account(coach_id) WHERE coach_id IS NOT NULL;
ALTER TABLE dbo.coach ADD CONSTRAINT CK_coach_experience CHECK (experience_years BETWEEN 0 AND 80);
