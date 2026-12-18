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
    SELECT branchRow.branch_id, canonical.service_id, source.unit_price, 'available'
    FROM dbo.branch branchRow
    CROSS JOIN (VALUES
        (N'Thuê vợt Pickleball', 'rental', 20000),
        (N'Nước uống', 'sale', 10000),
        (N'Bóng Pickleball', 'sale', 10000)
    ) source(name, kind, unit_price)
    CROSS APPLY (
        SELECT MIN(s.service_id) AS service_id
        FROM dbo.service s
        WHERE s.name = source.name AND s.service_kind = source.kind
    ) canonical
    WHERE canonical.service_id IS NOT NULL
        AND NOT EXISTS (
        SELECT 1
        FROM dbo.branch_service_offering o
        WHERE o.branch_id = branchRow.branch_id AND o.service_id = canonical.service_id
    );

    UPDATE offering
    SET availability_status = CASE
        WHEN catalog.name IN (N'Thuê vợt Pickleball', N'Bóng Pickleball', N'Nước uống')
             AND catalog.service_id = (
                 SELECT MIN(canonical.service_id)
                 FROM dbo.service canonical
                 WHERE canonical.name = catalog.name
                     AND canonical.service_kind = catalog.service_kind
             )
            THEN 'available'
        ELSE 'unavailable'
    END
    FROM dbo.branch_service_offering offering
    JOIN dbo.service catalog ON catalog.service_id = offering.service_id;

    UPDATE item
    SET branch_service_offering_id = canonical_offering.branch_service_offering_id
    FROM dbo.order_item item
    JOIN dbo.branch_service_offering old_offering
        ON old_offering.branch_service_offering_id = item.branch_service_offering_id
    JOIN dbo.service old_service ON old_service.service_id = old_offering.service_id
    JOIN (VALUES
        (N'Vợt', N'Thuê vợt Pickleball', 'rental'),
        (N'Vợt Demo', N'Thuê vợt Pickleball', 'rental'),
        (N'Thuê vợt Pickleball', N'Thuê vợt Pickleball', 'rental'),
        (N'Nước', N'Nước uống', 'sale'),
        (N'Nước Demo', N'Nước uống', 'sale'),
        (N'Nước uống', N'Nước uống', 'sale'),
        (N'Bóng Pickleball', N'Bóng Pickleball', 'sale')
    ) service_map(old_name, canonical_name, canonical_kind)
        ON service_map.old_name = old_service.name
    CROSS APPLY (
        SELECT MIN(canonical_service.service_id) AS service_id
        FROM dbo.service canonical_service
        WHERE canonical_service.name = service_map.canonical_name
            AND canonical_service.service_kind = service_map.canonical_kind
    ) canonical_service
    JOIN dbo.branch_service_offering canonical_offering
        ON canonical_offering.branch_id = old_offering.branch_id
        AND canonical_offering.service_id = canonical_service.service_id
    WHERE old_offering.service_id <> canonical_service.service_id;

    DELETE old_offering
    FROM dbo.branch_service_offering old_offering
    JOIN dbo.service old_service ON old_service.service_id = old_offering.service_id
    JOIN (VALUES
        (N'Vợt', N'Thuê vợt Pickleball', 'rental'),
        (N'Vợt Demo', N'Thuê vợt Pickleball', 'rental'),
        (N'Thuê vợt Pickleball', N'Thuê vợt Pickleball', 'rental'),
        (N'Nước', N'Nước uống', 'sale'),
        (N'Nước Demo', N'Nước uống', 'sale'),
        (N'Nước uống', N'Nước uống', 'sale'),
        (N'Bóng Pickleball', N'Bóng Pickleball', 'sale')
    ) service_map(old_name, canonical_name, canonical_kind)
        ON service_map.old_name = old_service.name
    CROSS APPLY (
        SELECT MIN(canonical_service.service_id) AS service_id
        FROM dbo.service canonical_service
        WHERE canonical_service.name = service_map.canonical_name
            AND canonical_service.service_kind = service_map.canonical_kind
    ) canonical_service
    WHERE old_offering.service_id <> canonical_service.service_id;
END;
