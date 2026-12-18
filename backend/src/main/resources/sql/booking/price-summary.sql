WITH charges AS (
    SELECT o.order_id, o.amount_due,
        SUM(CASE WHEN i.item_kind = 'court_fee' THEN i.line_amount ELSE 0 END) AS courts,
        SUM(CASE WHEN i.item_kind = 'coach_fee' THEN i.line_amount ELSE 0 END) AS coaches,
        SUM(CASE WHEN i.item_kind = 'rental' THEN i.line_amount ELSE 0 END) AS rentals,
        SUM(CASE WHEN i.item_kind = 'sale' THEN i.line_amount ELSE 0 END) AS sales
    FROM dbo.orders o
    LEFT JOIN dbo.order_item i ON i.order_id = o.order_id AND i.fulfillment_status <> 'cancelled'
    WHERE o.booking_id = :booking AND o.order_kind IN ('principal','additional')
      AND o.order_status <> 'cancelled'
    GROUP BY o.order_id, o.amount_due
)
SELECT SUM(courts), SUM(coaches), SUM(rentals), SUM(sales),
       COALESCE(SUM(v.discount_snapshot), 0), SUM(c.amount_due)
FROM charges c
OUTER APPLY (
    SELECT SUM(voucher.discount_snapshot) AS discount_snapshot
    FROM dbo.voucher_usage u JOIN dbo.voucher voucher ON voucher.voucher_id = u.voucher_id
    WHERE u.order_id = c.order_id AND u.usage_status IN ('held','used','restored')
) v
HAVING COUNT(*) > 0
