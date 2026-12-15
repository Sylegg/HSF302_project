SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;
SET XACT_ABORT OFF;

IF DB_NAME() <> N'HSF302_Foundation_Test'
    THROW 51022, 'Foundation test database required.', 1;

DECLARE @ownTransaction bit = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
IF @ownTransaction = 1 BEGIN TRANSACTION;
ELSE SAVE TRANSACTION constraints_fixture;

DECLARE @branch bigint, @type bigint, @court bigint, @customer bigint, @staff bigint;
DECLARE @start datetime2(3) = '2030-01-02T08:00:00.000',
        @end datetime2(3) = '2030-01-02T09:00:00.000';
INSERT dbo.branch (name, operating_status) VALUES (N'RT fixture', 'active');
SET @branch = SCOPE_IDENTITY();
INSERT dbo.court_type (name) VALUES (N'RT court type');
SET @type = SCOPE_IDENTITY();
INSERT dbo.court (branch_id, court_type_id, court_code, court_status) VALUES (@branch, @type, N'RT-1', 'active');
SET @court = SCOPE_IDENTITY();
INSERT dbo.account (role, phone_normalized, password_hash, account_status)
    VALUES ('customer', N'+12025550190', 'inert-test-fixture', 'active');
SET @customer = SCOPE_IDENTITY();
INSERT dbo.account (role, staff_branch_id, password_hash, account_status)
    VALUES ('staff', @branch, 'inert-test-fixture', 'active');
SET @staff = SCOPE_IDENTITY();

-- Staff without Branch
BEGIN TRY
    INSERT dbo.account (role, password_hash, account_status) VALUES ('staff', 'inert-test-fixture', 'active');
    THROW 51021, 'Expected rejection: Staff without Branch', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;

-- Active Customer without phone
BEGIN TRY
    INSERT dbo.account (role, password_hash, account_status) VALUES ('customer', 'inert-test-fixture', 'active');
    THROW 51021, 'Expected rejection: Active Customer without phone', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;

-- Admin linked to Branch
BEGIN TRY
    INSERT dbo.account (role, staff_branch_id, password_hash, account_status)
    VALUES ('admin', @branch, 'inert-test-fixture', 'active');
    THROW 51021, 'Expected rejection: Admin linked to Branch', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;

-- Allocation without owner
BEGIN TRY
    INSERT dbo.court_allocation (court_id, starts_at, ends_at, allocation_status)
    VALUES (@court, @start, @end, 'allocated');
    THROW 51021, 'Expected rejection: Allocation without owner', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;

-- Allocation with half of a Match key
BEGIN TRY
    INSERT dbo.court_allocation (court_id, match_tournament_id, starts_at, ends_at, allocation_status)
    VALUES (@court, 1, @start, @end, 'allocated');
    THROW 51021, 'Expected rejection: Allocation with half of a Match key', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;


DECLARE @tournament bigint, @otherTournament bigint;
INSERT dbo.tournament (branch_id, created_by_account_id, team_capacity, tournament_status)
VALUES (@branch, @staff, 4, 'draft');
SET @tournament = SCOPE_IDENTITY();
INSERT dbo.tournament (branch_id, created_by_account_id, team_capacity, tournament_status)
VALUES (@branch, @staff, 4, 'draft');
SET @otherTournament = SCOPE_IDENTITY();
INSERT dbo.tournament_matches (tournament_id, match_no, round_no, match_status)
VALUES (@tournament, 1, 1, 'unscheduled');
BEGIN TRY
    INSERT dbo.court_allocation (court_id, match_tournament_id, match_no, starts_at, ends_at, allocation_status)
    VALUES (@court, @otherTournament, 1, @start, @end, 'allocated');
    THROW 51021, 'Expected rejection: Match does not belong to this Tournament', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() <> 547 THROW;
END CATCH;

DECLARE @request uniqueidentifier = NEWID(), @fingerprint binary(32) = HASHBYTES('SHA2_256', 'demo');
DECLARE @booking bigint;
INSERT dbo.booking (branch_id, court_type_id, created_by_account_id, walk_in_name, walk_in_phone,
    source_kind, requested_court_count, starts_at, ends_at, booking_status, collection_mode,
    booking_request_id, booking_request_fingerprint)
VALUES (@branch, @type, @staff, N'Khách thử nghiệm', N'+12025550191',
    'walk_in', 1, @start, @end, 'confirmed', 'at_venue', @request, @fingerprint);
SET @booking = SCOPE_IDENTITY();

-- Repeated Booking key for same actor
BEGIN TRY
    INSERT dbo.booking (branch_id, court_type_id, created_by_account_id, walk_in_name, walk_in_phone,
        source_kind, requested_court_count, starts_at, ends_at, booking_status, collection_mode,
        booking_request_id, booking_request_fingerprint)
    VALUES (@branch, @type, @staff, N'Khách thử nghiệm', N'+12025550191',
        'walk_in', 1, @start, @end, 'confirmed', 'at_venue', @request, @fingerprint);
    THROW 51021, 'Expected rejection: Repeated Booking key for same actor', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;

-- Request ID without fingerprint
BEGIN TRY
    UPDATE dbo.booking SET booking_request_fingerprint = NULL WHERE booking_id = @booking;
    THROW 51021, 'Expected rejection: Request ID without fingerprint', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (547) THROW;
END CATCH;

INSERT dbo.booking (branch_id, court_type_id, customer_account_id, created_by_account_id,
    source_kind, requested_court_count, starts_at, ends_at, booking_status, collection_mode,
    booking_request_id, booking_request_fingerprint)
VALUES (@branch, @type, @customer, @customer, 'online', 1, @start, @end,
    'confirmed', 'at_venue', @request, @fingerprint);

INSERT dbo.court_allocation (court_id, booking_id, starts_at, ends_at, allocation_status)
VALUES (@court, @booking, @start, @end, 'allocated');

DECLARE @order bigint, @receipt1 bigint, @receipt2 bigint;
INSERT dbo.orders (branch_id, booking_id, order_kind, order_status, amount_due, currency, created_at)
VALUES (@branch, @booking, 'principal', 'awaiting_collection', 100000, 'VND', SYSUTCDATETIME());
SET @order = SCOPE_IDENTITY();
-- Second principal Order
BEGIN TRY
    INSERT dbo.orders (branch_id, booking_id, order_kind, order_status, amount_due, currency, created_at)
    VALUES (@branch, @booking, 'principal', 'awaiting_collection', 100000, 'VND', SYSUTCDATETIME());
    THROW 51021, 'Expected rejection: Second principal Order', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;


INSERT dbo.financial_transaction (context_order_id, flow_kind, amount_observed, currency,
    verification_status, reconciliation_status, recorded_at)
VALUES (@order, 'receipt', 100000, 'VND', 'verified', 'not_required', SYSUTCDATETIME());
SET @receipt1 = SCOPE_IDENTITY();
INSERT dbo.financial_transaction (context_order_id, flow_kind, amount_observed, currency,
    verification_status, reconciliation_status, recorded_at)
VALUES (@order, 'receipt', 100000, 'VND', 'verified', 'pending', SYSUTCDATETIME());
SET @receipt2 = SCOPE_IDENTITY();
INSERT dbo.order_collection (order_id, financial_transaction_id, credited_at)
VALUES (@order, @receipt1, SYSUTCDATETIME());
-- Second credited collection per Order
BEGIN TRY
    INSERT dbo.order_collection (order_id, financial_transaction_id, credited_at)
    VALUES (@order, @receipt2, SYSUTCDATETIME());
    THROW 51021, 'Expected rejection: Second credited collection per Order', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;


DECLARE @series bigint, @slot bigint;
INSERT dbo.recurring_series (branch_id, court_type_id, period_start, period_end, court_quantity, series_status)
VALUES (@branch, @type, '20300101', '20300108', 1, 'requested');
SET @series = SCOPE_IDENTITY();
INSERT dbo.recurring_slot (series_id, weekday, starts_at, ends_at) VALUES (@series, 3, '15:00', '16:00');
SET @slot = SCOPE_IDENTITY();
INSERT dbo.recurring_occurrence (slot_id, original_play_date, original_starts_at, original_ends_at, occurrence_status)
VALUES (@slot, '20300102', '15:00', '16:00', 'cancelled');
-- Regenerating a cancelled original occurrence
BEGIN TRY
    INSERT dbo.recurring_occurrence (slot_id, original_play_date, original_starts_at, original_ends_at, occurrence_status)
    VALUES (@slot, '20300102', '15:00', '16:00', 'scheduled');
    THROW 51021, 'Expected rejection: Regenerating a cancelled original occurrence', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;


DECLARE @offer bigint, @point bigint, @voucher bigint, @redemption uniqueidentifier = NEWID();
INSERT dbo.point_transaction (customer_account_id, source_order_id, point_kind, point_delta, recorded_at)
VALUES (@customer, @order, 'award', 10, SYSUTCDATETIME());
BEGIN TRY
    INSERT dbo.point_transaction (customer_account_id, source_order_id, point_kind, point_delta, recorded_at)
    VALUES (@customer, @order, 'award', 10, SYSUTCDATETIME());
    THROW 51021, 'Expected rejection: Repeated point award', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;

INSERT dbo.voucher_offer (title, points_required, discount_amount, min_order_amount, offer_status)
VALUES (N'RT offer', 10, 10000, 50000, 'active');
SET @offer = SCOPE_IDENTITY();
INSERT dbo.point_transaction (customer_account_id, point_kind, point_delta, recorded_at)
VALUES (@customer, 'redemption', -10, SYSUTCDATETIME());
SET @point = SCOPE_IDENTITY();
INSERT dbo.voucher (customer_account_id, voucher_offer_id, redemption_point_transaction_id, redemption_request_id,
    issued_at, expires_at, discount_snapshot)
VALUES (@customer, @offer, @point, @redemption, SYSUTCDATETIME(), DATEADD(day, 30, SYSUTCDATETIME()), 10000);
SET @voucher = SCOPE_IDENTITY();
INSERT dbo.point_transaction (customer_account_id, point_kind, point_delta, recorded_at)
VALUES (@customer, 'redemption', -10, SYSUTCDATETIME());
SET @point = SCOPE_IDENTITY();
-- Repeated voucher redemption request
BEGIN TRY
    INSERT dbo.voucher (customer_account_id, voucher_offer_id, redemption_point_transaction_id, redemption_request_id,
        issued_at, expires_at, discount_snapshot)
    VALUES (@customer, @offer, @point, @redemption, SYSUTCDATETIME(), DATEADD(day, 30, SYSUTCDATETIME()), 10000);
    THROW 51021, 'Expected rejection: Repeated voucher redemption request', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;

INSERT dbo.voucher_usage (voucher_id, order_id, usage_status, held_at)
VALUES (@voucher, @order, 'held', SYSUTCDATETIME());
-- Coach linkage is optional for legacy coach rows and exclusive to one Coach account.
DECLARE @coach bigint;
INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price) VALUES (@branch,N'RT Coach','active',100000);
SET @coach=SCOPE_IDENTITY();
INSERT dbo.account(role,coach_id,phone_normalized,password_hash,account_status)
    VALUES ('coach',@coach,N'+12025550191','inert-test-fixture','active');
BEGIN TRY
    INSERT dbo.account(role,coach_id,password_hash,account_status) VALUES ('coach',@coach,'inert-test-fixture','active');
    THROW 51023, 'Expected rejection: duplicate coach account', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601,2627) THROW;
END CATCH;
BEGIN TRY
    UPDATE dbo.account SET role='customer' WHERE coach_id=@coach;
    THROW 51024, 'Expected rejection: customer linked to coach', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() <> 547 THROW;
END CATCH;
-- Repeated effective voucher use
BEGIN TRY
    INSERT dbo.voucher_usage (voucher_id, order_id, usage_status, used_at)
    VALUES (@voucher, @order, 'used', SYSUTCDATETIME());
    THROW 51021, 'Expected rejection: Repeated effective voucher use', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() NOT IN (2601, 2627) THROW;
END CATCH;


IF @ownTransaction = 1 ROLLBACK TRANSACTION;
ELSE ROLLBACK TRANSACTION constraints_fixture;
SELECT 'Database constraints PASS: RT-02 and SQL assertions from RT-06/08/09/10. Service flows pending.' AS result;
