-- Preserve the original reservation and price for audit and settlement.
ALTER TABLE dbo.coach_reservation ADD ended_at datetime2(3) NULL;
GO
ALTER VIEW dbo.coach_earnings AS
WITH source_rows AS (
 SELECT r.coach_id, r.coach_reservation_id rid, r.booking_id, DATEADD(hour,7,r.starts_at) startTime,
 DATEADD(hour,7,r.ends_at) endTime, r.hourly_price_snapshot hourly, r.confirmed_fee fee, r.share_snapshot pct,
 CASE WHEN b.booking_status='no_show' THEN 'no_show' ELSE r.reservation_status END sessionState,
 CASE WHEN b.booking_status='completed' AND r.reservation_status='completed' THEN 1 ELSE 0 END done,
 CASE WHEN r.reservation_status='completed' AND b.booking_status='completed' THEN
   CASE WHEN b.checked_in_at IS NULL OR b.checked_out_at IS NULL
          OR b.checked_in_at NOT BETWEEN DATEADD(minute,-15,b.starts_at) AND DATEADD(minute,15,b.starts_at)
          OR handover.started IS NULL OR handover.started < b.starts_at OR handover.started < b.checked_in_at
          OR handover.started >= b.checked_out_at OR b.checked_out_at > SYSUTCDATETIME()
        THEN 'invalid'
        WHEN actual.finish < r.ends_at THEN 'early'
        WHEN handover.started >= r.ends_at THEN 'missed'
        WHEN DATEDIFF(minute,r.starts_at,handover.started)>0 THEN 'late'
   END END timeIssue,
 DATEADD(hour,7,actual.finish) actualEnd,
 CASE WHEN handover.started IS NULL OR actual.finish IS NULL OR actual.finish<=actual.beginAt THEN 0
      ELSE DATEDIFF(minute,actual.beginAt,actual.finish) END actualMinutes,
 o.collected, o.refunds, o.pending, v.amount reviewed, v.reason, v.id reviewId, v.refund_count,
 COALESCE(l.paid,0) paid, COALESCE(l.locked,0) locked,
 CASE WHEN EXISTS(SELECT 1 FROM dbo.coach_request q WHERE q.reservation_id=r.coach_reservation_id AND q.decision IS NULL) THEN 1 ELSE 0 END disputed
 FROM dbo.coach_reservation r JOIN dbo.booking b ON b.booking_id=r.booking_id
 OUTER APPLY (SELECT MIN(h.happened_at) started FROM dbo.booking_history h
              WHERE h.booking_id=b.booking_id AND h.event_kind='court_use_started') handover
 CROSS APPLY (SELECT CASE WHEN handover.started>r.starts_at THEN handover.started ELSE r.starts_at END beginAt,
              CASE WHEN r.ended_at IS NOT NULL THEN r.ended_at
                   WHEN b.checked_out_at < r.ends_at THEN b.checked_out_at
                   WHEN b.checked_out_at IS NOT NULL THEN r.ends_at END finish) actual
 OUTER APPLY (
  SELECT COUNT(DISTINCT CASE WHEN oc.order_id IS NOT NULL AND ord.order_status IN ('completed','collected') AND ord.currency='VND' THEN ord.order_id END) collected,
  COUNT(DISTINCT CASE WHEN f.completed_at IS NOT NULL THEN f.financial_transaction_id END) refunds,
  COUNT(CASE WHEN f.completed_at IS NULL AND f.verification_status<>'rejected' THEN 1 END) pending
  FROM dbo.order_item i JOIN dbo.orders ord ON ord.order_id=i.order_id
  LEFT JOIN dbo.order_collection oc ON oc.order_id=i.order_id
  LEFT JOIN dbo.financial_transaction f ON f.original_collection_id=oc.financial_transaction_id AND f.flow_kind='refund'
  WHERE i.coach_reservation_id=r.coach_reservation_id AND i.item_kind='coach_fee' AND ord.booking_id=b.booking_id AND ord.branch_id=b.branch_id
 ) o
 OUTER APPLY (SELECT TOP 1 * FROM dbo.coach_review WHERE reservation_id=r.coach_reservation_id ORDER BY id DESC) v
 OUTER APPLY (
  SELECT SUM(CASE WHEN a.paid_at IS NULL THEN t.amount ELSE 0 END) locked,
  SUM(CASE WHEN a.paid_at IS NOT NULL THEN t.amount ELSE 0 END) paid
  FROM dbo.coach_batch_line t JOIN dbo.coach_batch a ON a.id=t.batch_id WHERE t.reservation_id=r.coach_reservation_id AND a.voided_at IS NULL
 ) l
 WHERE r.reservation_status IN ('confirmed','completed','cancelled') OR b.booking_status='no_show'
)
SELECT *, CASE
 WHEN sessionState='cancelled' THEN 0
 WHEN sessionState='confirmed' OR pending>0 OR disputed=1 THEN NULL
 WHEN sessionState='completed' AND (done=0 OR collected<>1) THEN NULL
 WHEN reviewed IS NOT NULL AND refund_count=refunds THEN reviewed
 WHEN timeIssue IS NOT NULL THEN NULL
 WHEN sessionState='no_show' OR refunds>0 OR pct IS NULL OR fee IS NULL THEN NULL
 ELSE ROUND(fee*pct/100,0) END earned
FROM source_rows;
