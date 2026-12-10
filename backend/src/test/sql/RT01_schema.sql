SET NOCOUNT ON;

IF DB_NAME() <> N'HSF302_Foundation_Test'
    THROW 51000, 'Run this check only on HSF302_Foundation_Test.', 1;

IF CONVERT(int, SERVERPROPERTY('ProductMajorVersion')) < 15
   OR (SELECT compatibility_level FROM sys.databases WHERE database_id = DB_ID()) < 150
    THROW 51001, 'SQL Server 2019 or later and compatibility level 150 or higher required.', 1;

DECLARE @dbo int = SCHEMA_ID(N'dbo');
IF (SELECT COUNT(*) FROM sys.tables WHERE schema_id = @dbo AND name <> N'flyway_schema_history') <> 36
    THROW 51002, 'Expected 36 project tables.', 1;
IF (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = @dbo AND type = 'PK'
    AND parent_object_id <> ISNULL(OBJECT_ID(N'dbo.flyway_schema_history'), -1)) <> 36
    THROW 51003, 'Expected 36 project PKs.', 1;
IF (SELECT COUNT(*) FROM sys.foreign_keys WHERE schema_id = @dbo) <> 72
   OR EXISTS (SELECT 1 FROM sys.foreign_keys WHERE schema_id = @dbo
              AND (is_disabled = 1 OR is_not_trusted = 1 OR delete_referential_action <> 0 OR update_referential_action <> 0))
    THROW 51004, 'Expected 72 trusted NO ACTION FKs.', 1;
IF (SELECT COUNT(*) FROM sys.check_constraints WHERE schema_id = @dbo) <> 88
   OR EXISTS (SELECT 1 FROM sys.check_constraints WHERE schema_id = @dbo AND (is_disabled = 1 OR is_not_trusted = 1))
    THROW 51005, 'Expected 88 trusted CHECKs including the request-fields check.', 1;
IF (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = @dbo AND type = 'UQ') <> 12
    THROW 51006, 'Expected 12 UNIQUE constraints.', 1;
IF (SELECT COUNT(*) FROM sys.indexes i INNER JOIN sys.tables t ON i.object_id = t.object_id
    WHERE t.schema_id = @dbo AND i.is_unique = 1 AND i.has_filter = 1 AND i.is_disabled = 0) <> 14
    THROW 51007, 'Expected 14 filtered unique indexes including the Booking request key.', 1;
IF (SELECT COUNT(*) FROM sys.indexes i INNER JOIN sys.tables t ON i.object_id = t.object_id
    WHERE t.schema_id = @dbo AND t.name <> N'flyway_schema_history'
    AND i.type = 2 AND i.is_unique = 0 AND i.is_disabled = 0) <> 17
    THROW 51008, 'Expected 17 nonunique project indexes.', 1;

SELECT 'RT-01 schema catalog PASS' AS result;
