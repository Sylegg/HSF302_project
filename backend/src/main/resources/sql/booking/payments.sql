SELECT o.order_id, f.financial_transaction_id,
       CASE WHEN f.provider_scope LIKE 'vnpay%' THEN 'vnpay'
            WHEN f.provider_scope LIKE 'zalopay%' THEN 'zalopay'
            ELSE a.channel END, oc.credited_at, f.amount_observed
FROM dbo.orders o JOIN dbo.order_collection oc ON oc.order_id=o.order_id
JOIN dbo.financial_transaction f ON f.financial_transaction_id=oc.financial_transaction_id
LEFT JOIN dbo.payment_attempt a ON a.payment_attempt_id=f.payment_attempt_id
WHERE o.booking_id=:booking AND f.flow_kind='receipt' AND f.verification_status='verified' AND f.amount_observed>0
ORDER BY oc.credited_at, o.order_id
