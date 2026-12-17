ALTER TABLE dbo.coach ADD share_pct decimal(5,2) NOT NULL DEFAULT 70 CHECK (share_pct BETWEEN 0 AND 100);
ALTER TABLE dbo.coach_reservation ADD share_snapshot decimal(5,2) NULL CHECK (share_snapshot BETWEEN 0 AND 100);
CREATE TABLE dbo.coach_request (
 id bigint IDENTITY PRIMARY KEY, coach_id bigint NOT NULL REFERENCES dbo.coach,
 reservation_id bigint NULL REFERENCES dbo.coach_reservation,
 price decimal(19,0) NULL CHECK(price > 0),
 reason nvarchar(500) NOT NULL, created_at datetime2 DEFAULT SYSUTCDATETIME() NOT NULL,
 decision varchar(12) CHECK(decision IN ('approved','rejected','resolved')),
 reply nvarchar(500), decided_by bigint REFERENCES dbo.account, decided_at datetime2,
 CHECK ((price IS NULL AND reservation_id IS NOT NULL) OR (price IS NOT NULL AND reservation_id IS NULL))
);
CREATE UNIQUE INDEX UX_coach_request_pending ON dbo.coach_request(coach_id,reservation_id) WHERE decision IS NULL;
CREATE TABLE dbo.coach_batch (
 id bigint IDENTITY PRIMARY KEY, coach_id bigint NOT NULL REFERENCES dbo.coach,
 period char(7) NOT NULL, amount decimal(23,0) NOT NULL CHECK(amount>=0),
 closed_by bigint NOT NULL REFERENCES dbo.account, closed_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
 voided_by bigint REFERENCES dbo.account, voided_at datetime2, paid_by bigint REFERENCES dbo.account, paid_at datetime2, method varchar(10) CHECK(method IN ('cash','transfer')),
 reference nvarchar(100), note nvarchar(500)
);
CREATE UNIQUE INDEX UX_coach_payment ON dbo.coach_batch(reference) WHERE reference IS NOT NULL;
CREATE TABLE dbo.coach_batch_line (
 batch_id bigint NOT NULL REFERENCES dbo.coach_batch, reservation_id bigint NOT NULL REFERENCES dbo.coach_reservation,
 amount decimal(19,0) NOT NULL, PRIMARY KEY(batch_id,reservation_id)
);
CREATE INDEX IX_coach_line ON dbo.coach_batch_line(reservation_id);
CREATE TABLE dbo.coach_review (
 id bigint IDENTITY PRIMARY KEY, reservation_id bigint NOT NULL REFERENCES dbo.coach_reservation,
 amount decimal(19,0) NOT NULL CHECK(amount>=0), reason nvarchar(500) NOT NULL,
 refund_count int NOT NULL, reviewed_by bigint NOT NULL REFERENCES dbo.account,
 reviewed_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_coach_review ON dbo.coach_review(reservation_id,id);
GO
CREATE VIEW dbo.coach_earnings AS
WITH source_rows AS (
 SELECT r.coach_id, r.coach_reservation_id rid, r.booking_id, DATEADD(hour,7,r.starts_at) startTime,
 DATEADD(hour,7,r.ends_at) endTime, r.hourly_price_snapshot hourly, r.confirmed_fee fee, r.share_snapshot pct,
 CASE WHEN b.booking_status='no_show' THEN 'no_show' ELSE r.reservation_status END sessionState,
 CASE WHEN b.booking_status='completed' AND r.reservation_status='completed' THEN 1 ELSE 0 END done,
 o.collected, o.refunds, o.pending, v.amount reviewed, v.reason, v.id reviewId, v.refund_count,
 COALESCE(l.paid,0) paid, COALESCE(l.locked,0) locked,
 CASE WHEN EXISTS(SELECT 1 FROM dbo.coach_request q WHERE q.reservation_id=r.coach_reservation_id AND q.decision IS NULL) THEN 1 ELSE 0 END disputed
 FROM dbo.coach_reservation r JOIN dbo.booking b ON b.booking_id=r.booking_id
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
 WHEN sessionState='no_show' OR refunds>0 OR pct IS NULL OR fee IS NULL THEN NULL
 ELSE ROUND(fee*pct/100,0) END earned
FROM source_rows;
