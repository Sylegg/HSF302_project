-- Development fixture only. Keep outside the default migration location.
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;

IF DB_NAME() NOT IN (N'HSF302_Foundation_Dev', N'HSF302_Foundation_Test')
    THROW 51020, 'Sample data requires a dedicated foundation dev/test database.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.branch WHERE name = N'Chi nhánh Demo')
    INSERT dbo.branch (name, operating_status) VALUES (N'Chi nhánh Demo', 'active');
DECLARE @branch bigint = (SELECT MIN(branch_id) FROM dbo.branch WHERE name = N'Chi nhánh Demo');

IF NOT EXISTS (SELECT 1 FROM dbo.court_type WHERE name = N'Sân tiêu chuẩn Demo')
    INSERT dbo.court_type (name, description) VALUES (N'Sân tiêu chuẩn Demo', N'Dữ liệu mẫu phát triển');
DECLARE @courtType bigint = (SELECT MIN(court_type_id) FROM dbo.court_type WHERE name = N'Sân tiêu chuẩn Demo');

INSERT dbo.court (branch_id, court_type_id, court_code, court_status)
SELECT @branch, @courtType, source.code, 'active'
FROM (VALUES (N'DEMO-01'), (N'DEMO-02')) source(code)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.court c WHERE c.branch_id = @branch AND c.court_code = source.code
);

INSERT dbo.operating_hours (branch_id, weekday, opens_at, closes_at)
SELECT @branch, days.day_no, '07:00', '22:00'
FROM (VALUES (1),(2),(3),(4),(5),(6),(7)) days(day_no)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.operating_hours h WHERE h.branch_id = @branch AND h.weekday = days.day_no
);

INSERT dbo.pricing_rule (branch_id, court_type_id, day_group, starts_at, ends_at, effective_from, block_price)
SELECT @branch, @courtType, groups.day_group, '07:00', '22:00', '2026-01-01', groups.price
FROM (VALUES ('weekday', 50000), ('weekend', 65000)) groups(day_group, price)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.pricing_rule p WHERE p.branch_id = @branch AND p.court_type_id = @courtType
        AND p.day_group = groups.day_group
);

INSERT dbo.service (name, service_kind, unit_label)
SELECT source.name, source.kind, source.unit_label
FROM (VALUES (N'Vợt Demo', 'rental', N'chiếc/buổi'), (N'Nước Demo', 'sale', N'chai'))
    source(name, kind, unit_label)
WHERE NOT EXISTS (SELECT 1 FROM dbo.service s WHERE s.name = source.name);

INSERT dbo.branch_service_offering (branch_id, service_id, unit_price, availability_status)
SELECT @branch, s.service_id, CASE s.service_kind WHEN 'rental' THEN 20000 ELSE 10000 END, 'available'
FROM dbo.service s
WHERE s.name IN (N'Vợt Demo', N'Nước Demo')
    AND NOT EXISTS (SELECT 1 FROM dbo.branch_service_offering o
                    WHERE o.branch_id = @branch AND o.service_id = s.service_id);

IF NOT EXISTS (SELECT 1 FROM dbo.coach WHERE branch_id = @branch AND name = N'HLV Demo')
    INSERT dbo.coach (branch_id, name, coach_status, current_hourly_price)
    VALUES (@branch, N'HLV Demo', 'active', 200000);
DECLARE @coach bigint = (SELECT MIN(coach_id) FROM dbo.coach WHERE branch_id = @branch AND name = N'HLV Demo');

INSERT dbo.coach_availability (coach_id, weekday, starts_at, ends_at)
SELECT @coach, days.day_no, '09:00', '17:00'
FROM (VALUES (1),(2),(3),(4),(5),(6),(7)) days(day_no)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.coach_availability a WHERE a.coach_id = @coach AND a.weekday = days.day_no
);
