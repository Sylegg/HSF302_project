WITH ranked AS (
    SELECT court_id, allocation_status, hold_expires_at,
           ROW_NUMBER() OVER (PARTITION BY allocation_status ORDER BY released_at DESC, allocation_id DESC) AS seq
    FROM dbo.court_allocation WHERE booking_id = :booking
)
SELECT a.court_id, c.court_code, a.allocation_status, a.hold_expires_at
FROM ranked a JOIN dbo.court c ON c.court_id = a.court_id
WHERE a.allocation_status IN ('held', 'allocated', 'in_use')
   OR (a.allocation_status = 'released' AND a.seq <= :limit)
ORDER BY c.court_code
