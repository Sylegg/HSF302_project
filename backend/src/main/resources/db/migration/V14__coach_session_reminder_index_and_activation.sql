CREATE INDEX IX_coach_reservation_reminder_due
    ON dbo.coach_reservation (starts_at, reminder_sent_at, coach_id);

UPDATE dbo.account_verification
SET consumed_at = issued_at
WHERE purpose = 'registration'
    AND consumed_at IS NULL
    AND account_id IN (
        SELECT account_id
        FROM dbo.account
        WHERE role = 'coach' AND account_status = 'pending_verification'
    );

UPDATE dbo.account
SET account_status = 'active'
WHERE role = 'coach' AND account_status = 'pending_verification';
