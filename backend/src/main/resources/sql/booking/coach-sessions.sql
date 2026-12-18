SELECT r.coach_reservation_id, r.coach_id, c.name, c.bio, c.specialization, c.experience_years,
       r.hourly_price_snapshot, r.starts_at, r.ends_at, r.reservation_status, r.confirmed_fee, r.ended_at,
       CASE WHEN EXISTS (SELECT 1 FROM dbo.order_item i JOIN dbo.orders o ON o.order_id=i.order_id
           WHERE i.coach_reservation_id=r.coach_reservation_id AND i.fulfillment_status<>'cancelled'
           AND (o.order_status IN ('collected','completed')
               OR EXISTS (SELECT 1 FROM dbo.payment_attempt p WHERE p.order_id=o.order_id)
               OR EXISTS (SELECT 1 FROM dbo.order_collection oc WHERE oc.order_id=o.order_id)))
       THEN 1 ELSE 0 END
FROM dbo.coach_reservation r JOIN dbo.coach c ON c.coach_id=r.coach_id
WHERE r.booking_id=:booking AND r.reservation_status IN ('held','confirmed','completed','cancelled','expired')
ORDER BY r.starts_at, r.coach_reservation_id
