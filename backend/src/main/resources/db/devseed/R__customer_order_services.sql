-- Customer order catalog used only by the development profile.
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;

IF DB_NAME() = N'HSF302_Foundation_Dev'
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.branch WHERE name = N'Chi nhánh Demo')
        INSERT dbo.branch (name, operating_status) VALUES (N'Chi nhánh Demo', 'active');
    DECLARE @branch bigint = (SELECT MIN(branch_id) FROM dbo.branch WHERE name = N'Chi nhánh Demo');

    INSERT dbo.service (name, service_kind, unit_label)
    SELECT source.name, source.kind, source.unit_label
    FROM (VALUES
        (N'Thuê vợt Pickleball', 'rental', N'chiếc/buổi'),
        (N'Nước uống', 'sale', N'chai'),
        (N'Bóng Pickleball', 'sale', N'quả')
    ) source(name, kind, unit_label)
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.service s
        WHERE s.name = source.name AND s.service_kind = source.kind
    );

    INSERT dbo.branch_service_offering (branch_id, service_id, unit_price, availability_status)
    SELECT @branch, s.service_id, source.unit_price, 'available'
    FROM (VALUES
        (N'Thuê vợt Pickleball', 'rental', 20000),
        (N'Nước uống', 'sale', 10000),
        (N'Bóng Pickleball', 'sale', 10000)
    ) source(name, kind, unit_price)
    JOIN dbo.service s ON s.name = source.name AND s.service_kind = source.kind
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.branch_service_offering o
        WHERE o.branch_id = @branch AND o.service_id = s.service_id
    );
END;
