IF COL_LENGTH(N'dbo.team_member', N'registration_name') IS NULL
BEGIN
    ALTER TABLE dbo.team_member ADD registration_name NVARCHAR(160) NULL;
END;
