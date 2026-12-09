-- PDM baseline b4b429a. Deploy only to a provisioned SQL Server 2022 database.
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

CREATE TABLE [dbo].[branch] (
    [branch_id] BIGINT IDENTITY(1,1) NOT NULL,
    [name] NVARCHAR(160) NOT NULL,
    [operating_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_branch] PRIMARY KEY CLUSTERED ([branch_id]),
    CONSTRAINT [CK_branch_operating_status] CHECK (operating_status IN ('active', 'inactive'))
);

CREATE TABLE [dbo].[court_type] (
    [court_type_id] BIGINT IDENTITY(1,1) NOT NULL,
    [name] NVARCHAR(160) NOT NULL,
    [description] NVARCHAR(1000) NULL,
    CONSTRAINT [PK_court_type] PRIMARY KEY CLUSTERED ([court_type_id])
);

CREATE TABLE [dbo].[service] (
    [service_id] BIGINT IDENTITY(1,1) NOT NULL,
    [name] NVARCHAR(160) NOT NULL,
    [service_kind] VARCHAR(32) NOT NULL,
    [unit_label] NVARCHAR(160) NOT NULL,
    CONSTRAINT [PK_service] PRIMARY KEY CLUSTERED ([service_id]),
    CONSTRAINT [CK_service_service_kind] CHECK (service_kind IN ('rental', 'sale'))
);

CREATE TABLE [dbo].[voucher_offer] (
    [voucher_offer_id] BIGINT IDENTITY(1,1) NOT NULL,
    [title] NVARCHAR(160) NOT NULL,
    [points_required] INT NOT NULL,
    [discount_amount] DECIMAL(19,4) NOT NULL,
    [min_order_amount] DECIMAL(19,4) NOT NULL,
    [offer_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_voucher_offer] PRIMARY KEY CLUSTERED ([voucher_offer_id]),
    CONSTRAINT [CK_voucher_offer_offer_status] CHECK (offer_status IN ('active', 'inactive')),
    CONSTRAINT [CK_voucher_offer_values] CHECK (points_required > 0 AND discount_amount >= 0 AND min_order_amount >= 0)
);

CREATE TABLE [dbo].[account] (
    [account_id] BIGINT IDENTITY(1,1) NOT NULL,
    [role] VARCHAR(16) NOT NULL,
    [staff_branch_id] BIGINT NULL,
    [phone_normalized] NVARCHAR(32) COLLATE Latin1_General_100_BIN2 NULL,
    [email_normalized] NVARCHAR(254) COLLATE Latin1_General_100_BIN2 NULL,
    [password_hash] VARCHAR(255) NOT NULL,
    [account_status] VARCHAR(32) NOT NULL,
    [email_verified_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_account] PRIMARY KEY CLUSTERED ([account_id]),
    CONSTRAINT [CK_account_role] CHECK (role IN ('admin', 'staff', 'customer')),
    CONSTRAINT [CK_account_account_status] CHECK (account_status IN ('pending_verification', 'active', 'locked')),
    CONSTRAINT [CK_account_role_branch] CHECK ((role = 'staff' AND staff_branch_id IS NOT NULL) OR (role IN ('admin', 'customer') AND staff_branch_id IS NULL)),
    CONSTRAINT [CK_account_customer_phone] CHECK (role <> 'customer' OR account_status <> 'active' OR (phone_normalized IS NOT NULL AND LEN(phone_normalized) > 0)),
    CONSTRAINT [FK_account_1] FOREIGN KEY ([staff_branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[court] (
    [court_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [court_type_id] BIGINT NOT NULL,
    [court_code] NVARCHAR(64) NOT NULL,
    [court_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_court] PRIMARY KEY CLUSTERED ([court_id]),
    CONSTRAINT [UQ_court_01] UNIQUE NONCLUSTERED ([branch_id], [court_code]),
    CONSTRAINT [CK_court_court_status] CHECK (court_status IN ('active', 'inactive')),
    CONSTRAINT [FK_court_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_court_2] FOREIGN KEY ([court_type_id])
        REFERENCES [dbo].[court_type] ([court_type_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[operating_hours] (
    [operating_hours_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [weekday] TINYINT NOT NULL,
    [opens_at] TIME(0) NOT NULL,
    [closes_at] TIME(0) NOT NULL,
    CONSTRAINT [PK_operating_hours] PRIMARY KEY CLUSTERED ([operating_hours_id]),
    CONSTRAINT [UQ_operating_hours_02] UNIQUE NONCLUSTERED ([branch_id], [weekday], [opens_at], [closes_at]),
    CONSTRAINT [CK_operating_hours_ordered_interval] CHECK (opens_at < closes_at),
    CONSTRAINT [CK_operating_hours_values] CHECK (weekday BETWEEN 1 AND 7),
    CONSTRAINT [FK_operating_hours_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[pricing_rule] (
    [pricing_rule_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [court_type_id] BIGINT NOT NULL,
    [day_group] VARCHAR(32) NOT NULL,
    [starts_at] TIME(0) NOT NULL,
    [ends_at] TIME(0) NOT NULL,
    [effective_from] DATE NOT NULL,
    [effective_until] DATE NULL,
    [block_price] DECIMAL(19,4) NOT NULL,
    CONSTRAINT [PK_pricing_rule] PRIMARY KEY CLUSTERED ([pricing_rule_id]),
    CONSTRAINT [UQ_pricing_rule_03] UNIQUE NONCLUSTERED ([branch_id], [court_type_id], [day_group], [starts_at], [ends_at], [effective_from]),
    CONSTRAINT [CK_pricing_rule_day_group] CHECK (day_group IN ('weekday', 'weekend')),
    CONSTRAINT [CK_pricing_rule_effective_bounds] CHECK (effective_until IS NULL OR effective_until >= effective_from),
    CONSTRAINT [CK_pricing_rule_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_pricing_rule_values] CHECK (block_price >= 0),
    CONSTRAINT [FK_pricing_rule_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_pricing_rule_2] FOREIGN KEY ([court_type_id])
        REFERENCES [dbo].[court_type] ([court_type_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[branch_service_offering] (
    [branch_service_offering_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [service_id] BIGINT NOT NULL,
    [unit_price] DECIMAL(19,4) NOT NULL,
    [availability_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_branch_service_offering] PRIMARY KEY CLUSTERED ([branch_service_offering_id]),
    CONSTRAINT [UQ_branch_service_offering_06] UNIQUE NONCLUSTERED ([branch_id], [service_id]),
    CONSTRAINT [CK_branch_service_offering_availability_status] CHECK (availability_status IN ('available', 'unavailable')),
    CONSTRAINT [CK_branch_service_offering_values] CHECK (unit_price >= 0),
    CONSTRAINT [FK_branch_service_offering_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_branch_service_offering_2] FOREIGN KEY ([service_id])
        REFERENCES [dbo].[service] ([service_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[coach] (
    [coach_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [name] NVARCHAR(160) NOT NULL,
    [coach_status] VARCHAR(32) NOT NULL,
    [current_hourly_price] DECIMAL(19,4) NOT NULL,
    CONSTRAINT [PK_coach] PRIMARY KEY CLUSTERED ([coach_id]),
    CONSTRAINT [CK_coach_coach_status] CHECK (coach_status IN ('active', 'inactive')),
    CONSTRAINT [CK_coach_values] CHECK (current_hourly_price >= 0),
    CONSTRAINT [FK_coach_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[account_verification] (
    [verification_id] BIGINT IDENTITY(1,1) NOT NULL,
    [account_id] BIGINT NULL,
    [target_email_normalized] NVARCHAR(254) COLLATE Latin1_General_100_BIN2 NOT NULL,
    [purpose] VARCHAR(32) NOT NULL,
    [otp_verifier] VARBINARY(256) NOT NULL,
    [issued_at] DATETIME2(3) NOT NULL,
    [expires_at] DATETIME2(3) NOT NULL,
    [consumed_at] DATETIME2(3) NULL,
    [failed_attempts] INT NOT NULL CONSTRAINT [DF_account_verification_failed_attempts] DEFAULT (0),
    [resend_count] INT NOT NULL CONSTRAINT [DF_account_verification_resend_count] DEFAULT (0),
    [last_sent_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_account_verification] PRIMARY KEY CLUSTERED ([verification_id]),
    CONSTRAINT [CK_account_verification_purpose] CHECK (purpose IN ('registration', 'password_reset')),
    CONSTRAINT [CK_account_verification_window] CHECK (expires_at > issued_at AND (consumed_at IS NULL OR (consumed_at >= issued_at AND consumed_at < expires_at))),
    CONSTRAINT [CK_account_verification_reset_owner] CHECK (purpose <> 'password_reset' OR account_id IS NOT NULL),
    CONSTRAINT [CK_account_verification_values] CHECK (failed_attempts >= 0 AND resend_count >= 0),
    CONSTRAINT [FK_account_verification_1] FOREIGN KEY ([account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[maintenance] (
    [maintenance_id] BIGINT IDENTITY(1,1) NOT NULL,
    [reason] NVARCHAR(1000) NOT NULL,
    [maintenance_status] VARCHAR(32) NOT NULL,
    [created_by_account_id] BIGINT NULL,
    CONSTRAINT [PK_maintenance] PRIMARY KEY CLUSTERED ([maintenance_id]),
    CONSTRAINT [CK_maintenance_maintenance_status] CHECK (maintenance_status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    CONSTRAINT [FK_maintenance_1] FOREIGN KEY ([created_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[recurring_series] (
    [series_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [court_type_id] BIGINT NOT NULL,
    [requested_by_account_id] BIGINT NULL,
    [period_start] DATE NOT NULL,
    [period_end] DATE NOT NULL,
    [court_quantity] INT NOT NULL,
    [series_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_recurring_series] PRIMARY KEY CLUSTERED ([series_id]),
    CONSTRAINT [CK_recurring_series_series_status] CHECK (series_status IN ('requested', 'confirmed', 'cancelled', 'completed')),
    CONSTRAINT [CK_recurring_series_period] CHECK (period_end >= period_start),
    CONSTRAINT [CK_recurring_series_values] CHECK (court_quantity > 0),
    CONSTRAINT [FK_recurring_series_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_recurring_series_2] FOREIGN KEY ([court_type_id])
        REFERENCES [dbo].[court_type] ([court_type_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_recurring_series_3] FOREIGN KEY ([requested_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[coach_availability] (
    [coach_availability_id] BIGINT IDENTITY(1,1) NOT NULL,
    [coach_id] BIGINT NOT NULL,
    [weekday] TINYINT NOT NULL,
    [starts_at] TIME(0) NOT NULL,
    [ends_at] TIME(0) NOT NULL,
    CONSTRAINT [PK_coach_availability] PRIMARY KEY CLUSTERED ([coach_availability_id]),
    CONSTRAINT [UQ_coach_availability_07] UNIQUE NONCLUSTERED ([coach_id], [weekday], [starts_at], [ends_at]),
    CONSTRAINT [CK_coach_availability_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_coach_availability_values] CHECK (weekday BETWEEN 1 AND 7),
    CONSTRAINT [FK_coach_availability_1] FOREIGN KEY ([coach_id])
        REFERENCES [dbo].[coach] ([coach_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[tournament] (
    [tournament_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [created_by_account_id] BIGINT NOT NULL,
    [registration_opens_at] DATETIME2(3) NULL,
    [registration_closes_at] DATETIME2(3) NULL,
    [team_capacity] INT NOT NULL,
    [tournament_status] VARCHAR(32) NOT NULL,
    [prize_description] NVARCHAR(1000) NULL,
    CONSTRAINT [PK_tournament] PRIMARY KEY CLUSTERED ([tournament_id]),
    CONSTRAINT [CK_tournament_tournament_status] CHECK (tournament_status IN ('draft', 'registration_open', 'registration_closed', 'in_progress', 'completed', 'cancelled')),
    CONSTRAINT [CK_tournament_optional_interval] CHECK ((registration_opens_at IS NULL AND registration_closes_at IS NULL) OR (registration_opens_at IS NOT NULL AND registration_closes_at IS NOT NULL AND registration_opens_at < registration_closes_at)),
    CONSTRAINT [CK_tournament_values] CHECK (team_capacity > 0),
    CONSTRAINT [FK_tournament_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_tournament_2] FOREIGN KEY ([created_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[recurring_slot] (
    [slot_id] BIGINT IDENTITY(1,1) NOT NULL,
    [series_id] BIGINT NOT NULL,
    [weekday] TINYINT NOT NULL,
    [starts_at] TIME(0) NOT NULL,
    [ends_at] TIME(0) NOT NULL,
    CONSTRAINT [PK_recurring_slot] PRIMARY KEY CLUSTERED ([slot_id]),
    CONSTRAINT [UQ_recurring_slot_04] UNIQUE NONCLUSTERED ([series_id], [weekday], [starts_at], [ends_at]),
    CONSTRAINT [CK_recurring_slot_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_recurring_slot_values] CHECK (weekday BETWEEN 1 AND 7),
    CONSTRAINT [FK_recurring_slot_1] FOREIGN KEY ([series_id])
        REFERENCES [dbo].[recurring_series] ([series_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[team] (
    [tournament_id] BIGINT NOT NULL,
    [team_no] INT NOT NULL,
    [submitted_by_account_id] BIGINT NOT NULL,
    [team_name] NVARCHAR(160) NULL,
    [registration_status] VARCHAR(32) NOT NULL,
    [submitted_at] DATETIME2(3) NOT NULL,
    CONSTRAINT [PK_team] PRIMARY KEY CLUSTERED ([tournament_id], [team_no]),
    CONSTRAINT [CK_team_registration_status] CHECK (registration_status IN ('received', 'confirmed', 'rejected', 'withdrawn', 'participation_ended')),
    CONSTRAINT [CK_team_values] CHECK (team_no > 0),
    CONSTRAINT [FK_team_1] FOREIGN KEY ([tournament_id])
        REFERENCES [dbo].[tournament] ([tournament_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_team_2] FOREIGN KEY ([submitted_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[tournament_matches] (
    [tournament_id] BIGINT NOT NULL,
    [match_no] INT NOT NULL,
    [round_no] INT NOT NULL,
    [match_status] VARCHAR(32) NOT NULL,
    [scheduled_start] DATETIME2(3) NULL,
    [scheduled_end] DATETIME2(3) NULL,
    CONSTRAINT [PK_tournament_matches] PRIMARY KEY CLUSTERED ([tournament_id], [match_no]),
    CONSTRAINT [CK_tournament_matches_match_status] CHECK (match_status IN ('unscheduled', 'scheduled', 'in_play', 'result_recorded', 'finalized', 'cancelled')),
    CONSTRAINT [CK_tournament_matches_optional_interval] CHECK ((scheduled_start IS NULL AND scheduled_end IS NULL) OR (scheduled_start IS NOT NULL AND scheduled_end IS NOT NULL AND scheduled_start < scheduled_end)),
    CONSTRAINT [CK_tournament_matches_values] CHECK (match_no > 0 AND round_no > 0),
    CONSTRAINT [FK_tournament_matches_1] FOREIGN KEY ([tournament_id])
        REFERENCES [dbo].[tournament] ([tournament_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[recurring_occurrence] (
    [occurrence_id] BIGINT IDENTITY(1,1) NOT NULL,
    [slot_id] BIGINT NOT NULL,
    [original_play_date] DATE NOT NULL,
    [original_starts_at] TIME(0) NOT NULL,
    [original_ends_at] TIME(0) NOT NULL,
    [occurrence_status] VARCHAR(32) NOT NULL,
    CONSTRAINT [PK_recurring_occurrence] PRIMARY KEY CLUSTERED ([occurrence_id]),
    CONSTRAINT [UQ_recurring_occurrence_05] UNIQUE NONCLUSTERED ([slot_id], [original_play_date], [original_starts_at], [original_ends_at]),
    CONSTRAINT [CK_recurring_occurrence_occurrence_status] CHECK (occurrence_status IN ('scheduled', 'cancelled', 'completed')),
    CONSTRAINT [CK_recurring_occurrence_ordered_interval] CHECK (original_starts_at < original_ends_at),
    CONSTRAINT [FK_recurring_occurrence_1] FOREIGN KEY ([slot_id])
        REFERENCES [dbo].[recurring_slot] ([slot_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[team_member] (
    [tournament_id] BIGINT NOT NULL,
    [customer_account_id] BIGINT NOT NULL,
    [team_no] INT NOT NULL,
    CONSTRAINT [PK_team_member] PRIMARY KEY CLUSTERED ([tournament_id], [customer_account_id]),
    CONSTRAINT [CK_team_member_values] CHECK (team_no > 0),
    CONSTRAINT [FK_team_member_1] FOREIGN KEY ([tournament_id], [team_no])
        REFERENCES [dbo].[team] ([tournament_id], [team_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_team_member_2] FOREIGN KEY ([customer_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[match_team] (
    [tournament_id] BIGINT NOT NULL,
    [match_no] INT NOT NULL,
    [team_slot] TINYINT NOT NULL,
    [team_no] INT NOT NULL,
    CONSTRAINT [PK_match_team] PRIMARY KEY CLUSTERED ([tournament_id], [match_no], [team_slot]),
    CONSTRAINT [UQ_match_team_11] UNIQUE NONCLUSTERED ([tournament_id], [match_no], [team_no]),
    CONSTRAINT [CK_match_team_values] CHECK (match_no > 0 AND team_slot IN (1, 2) AND team_no > 0),
    CONSTRAINT [FK_match_team_1] FOREIGN KEY ([tournament_id], [match_no])
        REFERENCES [dbo].[tournament_matches] ([tournament_id], [match_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_match_team_2] FOREIGN KEY ([tournament_id], [team_no])
        REFERENCES [dbo].[team] ([tournament_id], [team_no]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[match_result_revision] (
    [tournament_id] BIGINT NOT NULL,
    [match_no] INT NOT NULL,
    [revision_no] INT NOT NULL,
    [winner_team_no] INT NOT NULL,
    [recorded_by_account_id] BIGINT NOT NULL,
    [score_description] NVARCHAR(1000) NOT NULL,
    [recorded_at] DATETIME2(3) NOT NULL,
    [is_current] BIT NOT NULL,
    CONSTRAINT [PK_match_result_revision] PRIMARY KEY CLUSTERED ([tournament_id], [match_no], [revision_no]),
    CONSTRAINT [CK_match_result_revision_values] CHECK (match_no > 0 AND revision_no > 0 AND winner_team_no > 0),
    CONSTRAINT [FK_match_result_revision_1] FOREIGN KEY ([tournament_id], [match_no])
        REFERENCES [dbo].[tournament_matches] ([tournament_id], [match_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_match_result_revision_2] FOREIGN KEY ([tournament_id], [winner_team_no])
        REFERENCES [dbo].[team] ([tournament_id], [team_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_match_result_revision_3] FOREIGN KEY ([recorded_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[match_progression] (
    [tournament_id] BIGINT NOT NULL,
    [target_match_no] INT NOT NULL,
    [target_slot] TINYINT NOT NULL,
    [source_match_no] INT NULL,
    [bye_team_no] INT NULL,
    CONSTRAINT [PK_match_progression] PRIMARY KEY CLUSTERED ([tournament_id], [target_match_no], [target_slot]),
    CONSTRAINT [CK_match_progression_source] CHECK ((source_match_no IS NOT NULL AND bye_team_no IS NULL AND source_match_no <> target_match_no) OR (source_match_no IS NULL AND bye_team_no IS NOT NULL)),
    CONSTRAINT [CK_match_progression_values] CHECK (target_match_no > 0 AND target_slot IN (1, 2) AND source_match_no > 0 AND bye_team_no > 0),
    CONSTRAINT [FK_match_progression_1] FOREIGN KEY ([tournament_id], [target_match_no])
        REFERENCES [dbo].[tournament_matches] ([tournament_id], [match_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_match_progression_2] FOREIGN KEY ([tournament_id], [source_match_no])
        REFERENCES [dbo].[tournament_matches] ([tournament_id], [match_no]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_match_progression_3] FOREIGN KEY ([tournament_id], [bye_team_no])
        REFERENCES [dbo].[team] ([tournament_id], [team_no]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[booking] (
    [booking_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [court_type_id] BIGINT NOT NULL,
    [occurrence_id] BIGINT NULL,
    [customer_account_id] BIGINT NULL,
    [created_by_account_id] BIGINT NULL,
    [walk_in_name] NVARCHAR(160) NULL,
    [walk_in_phone] NVARCHAR(32) NULL,
    [source_kind] VARCHAR(32) NOT NULL,
    [requested_court_count] INT NOT NULL,
    [starts_at] DATETIME2(3) NOT NULL,
    [ends_at] DATETIME2(3) NOT NULL,
    [booking_status] VARCHAR(32) NOT NULL,
    [collection_mode] VARCHAR(32) NOT NULL,
    [confirmed_total] DECIMAL(19,4) NULL,
    [confirmed_at] DATETIME2(3) NULL,
    [checked_in_at] DATETIME2(3) NULL,
    [checked_out_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_booking] PRIMARY KEY CLUSTERED ([booking_id]),
    CONSTRAINT [CK_booking_booking_status] CHECK (booking_status IN ('requested', 'held', 'confirmed', 'rejected', 'expired', 'checked_in', 'completed', 'no_show', 'cancelled')),
    CONSTRAINT [CK_booking_collection_mode] CHECK (collection_mode IN ('online', 'at_venue')),
    CONSTRAINT [CK_booking_source_kind] CHECK (source_kind IN ('online', 'walk_in')),
    CONSTRAINT [CK_booking_walk_in] CHECK (source_kind <> 'walk_in' OR (walk_in_name IS NOT NULL AND LEN(walk_in_name) > 0 AND walk_in_phone IS NOT NULL AND LEN(walk_in_phone) > 0)),
    CONSTRAINT [CK_booking_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_booking_values] CHECK (requested_court_count > 0 AND confirmed_total >= 0),
    CONSTRAINT [FK_booking_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_2] FOREIGN KEY ([court_type_id])
        REFERENCES [dbo].[court_type] ([court_type_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_3] FOREIGN KEY ([occurrence_id])
        REFERENCES [dbo].[recurring_occurrence] ([occurrence_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_4] FOREIGN KEY ([customer_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_5] FOREIGN KEY ([created_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[court_allocation] (
    [allocation_id] BIGINT IDENTITY(1,1) NOT NULL,
    [court_id] BIGINT NOT NULL,
    [booking_id] BIGINT NULL,
    [maintenance_id] BIGINT NULL,
    [match_tournament_id] BIGINT NULL,
    [match_no] INT NULL,
    [starts_at] DATETIME2(3) NOT NULL,
    [ends_at] DATETIME2(3) NOT NULL,
    [allocation_status] VARCHAR(32) NOT NULL,
    [hold_expires_at] DATETIME2(3) NULL,
    [released_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_court_allocation] PRIMARY KEY CLUSTERED ([allocation_id]),
    CONSTRAINT [CK_court_allocation_allocation_status] CHECK (allocation_status IN ('pending', 'held', 'allocated', 'rejected', 'in_use', 'released', 'expired')),
    CONSTRAINT [CK_court_allocation_match_pair] CHECK ((match_tournament_id IS NULL AND match_no IS NULL) OR (match_tournament_id IS NOT NULL AND match_no IS NOT NULL)),
    CONSTRAINT [CK_court_allocation_one_owner] CHECK ((CASE WHEN booking_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN maintenance_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN match_tournament_id IS NOT NULL THEN 1 ELSE 0 END) = 1),
    CONSTRAINT [CK_court_allocation_hold] CHECK (allocation_status <> 'held' OR (booking_id IS NOT NULL AND hold_expires_at IS NOT NULL AND hold_expires_at <= starts_at)),
    CONSTRAINT [CK_court_allocation_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_court_allocation_values] CHECK (match_no > 0),
    CONSTRAINT [FK_court_allocation_1] FOREIGN KEY ([court_id])
        REFERENCES [dbo].[court] ([court_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_court_allocation_2] FOREIGN KEY ([booking_id])
        REFERENCES [dbo].[booking] ([booking_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_court_allocation_3] FOREIGN KEY ([maintenance_id])
        REFERENCES [dbo].[maintenance] ([maintenance_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_court_allocation_4] FOREIGN KEY ([match_tournament_id], [match_no])
        REFERENCES [dbo].[tournament_matches] ([tournament_id], [match_no]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[booking_history] (
    [booking_history_id] BIGINT IDENTITY(1,1) NOT NULL,
    [booking_id] BIGINT NOT NULL,
    [actor_account_id] BIGINT NULL,
    [event_kind] VARCHAR(32) NOT NULL,
    [happened_at] DATETIME2(3) NOT NULL,
    [status_before] VARCHAR(32) NULL,
    [status_after] VARCHAR(32) NULL,
    [starts_before] DATETIME2(3) NULL,
    [ends_before] DATETIME2(3) NULL,
    [starts_after] DATETIME2(3) NULL,
    [ends_after] DATETIME2(3) NULL,
    [price_before] DECIMAL(19,4) NULL,
    [price_after] DECIMAL(19,4) NULL,
    [reason] NVARCHAR(1000) NULL,
    CONSTRAINT [PK_booking_history] PRIMARY KEY CLUSTERED ([booking_history_id]),
    CONSTRAINT [CK_booking_history_values] CHECK (price_before >= 0 AND price_after >= 0),
    CONSTRAINT [FK_booking_history_1] FOREIGN KEY ([booking_id])
        REFERENCES [dbo].[booking] ([booking_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_history_2] FOREIGN KEY ([actor_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[orders] (
    [order_id] BIGINT IDENTITY(1,1) NOT NULL,
    [branch_id] BIGINT NOT NULL,
    [booking_id] BIGINT NULL,
    [customer_account_id] BIGINT NULL,
    [created_by_account_id] BIGINT NULL,
    [service_guest_name] NVARCHAR(160) NULL,
    [service_guest_phone] NVARCHAR(32) NULL,
    [order_kind] VARCHAR(32) NOT NULL,
    [order_status] VARCHAR(32) NOT NULL,
    [amount_due] DECIMAL(19,4) NOT NULL,
    [currency] CHAR(3) NOT NULL,
    [service_completed_at] DATETIME2(3) NULL,
    [created_at] DATETIME2(3) NOT NULL,
    CONSTRAINT [PK_orders] PRIMARY KEY CLUSTERED ([order_id]),
    CONSTRAINT [CK_orders_order_kind] CHECK (order_kind IN ('principal', 'additional', 'standalone')),
    CONSTRAINT [CK_orders_order_status] CHECK (order_status IN ('draft', 'awaiting_collection', 'collected', 'completed', 'cancelled')),
    CONSTRAINT [CK_orders_booking_kind] CHECK ((order_kind IN ('principal', 'additional') AND booking_id IS NOT NULL) OR (order_kind = 'standalone' AND booking_id IS NULL)),
    CONSTRAINT [CK_orders_values] CHECK (amount_due >= 0),
    CONSTRAINT [FK_orders_1] FOREIGN KEY ([branch_id])
        REFERENCES [dbo].[branch] ([branch_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_orders_2] FOREIGN KEY ([booking_id])
        REFERENCES [dbo].[booking] ([booking_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_orders_3] FOREIGN KEY ([customer_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_orders_4] FOREIGN KEY ([created_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[coach_reservation] (
    [coach_reservation_id] BIGINT IDENTITY(1,1) NOT NULL,
    [coach_id] BIGINT NOT NULL,
    [booking_id] BIGINT NOT NULL,
    [starts_at] DATETIME2(3) NOT NULL,
    [ends_at] DATETIME2(3) NOT NULL,
    [reservation_status] VARCHAR(32) NOT NULL,
    [hold_expires_at] DATETIME2(3) NULL,
    [hourly_price_snapshot] DECIMAL(19,4) NULL,
    [confirmed_fee] DECIMAL(19,4) NULL,
    CONSTRAINT [PK_coach_reservation] PRIMARY KEY CLUSTERED ([coach_reservation_id]),
    CONSTRAINT [CK_coach_reservation_reservation_status] CHECK (reservation_status IN ('requested', 'held', 'confirmed', 'rejected', 'expired', 'completed', 'cancelled')),
    CONSTRAINT [CK_coach_reservation_hold] CHECK (reservation_status <> 'held' OR (hold_expires_at IS NOT NULL AND hold_expires_at <= starts_at)),
    CONSTRAINT [CK_coach_reservation_ordered_interval] CHECK (starts_at < ends_at),
    CONSTRAINT [CK_coach_reservation_values] CHECK (hourly_price_snapshot >= 0 AND confirmed_fee >= 0),
    CONSTRAINT [FK_coach_reservation_1] FOREIGN KEY ([coach_id])
        REFERENCES [dbo].[coach] ([coach_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_coach_reservation_2] FOREIGN KEY ([booking_id])
        REFERENCES [dbo].[booking] ([booking_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[booking_price_block] (
    [booking_price_block_id] BIGINT IDENTITY(1,1) NOT NULL,
    [booking_id] BIGINT NOT NULL,
    [pricing_rule_id] BIGINT NULL,
    [history_id] BIGINT NULL,
    [block_starts_at] DATETIME2(3) NOT NULL,
    [court_quantity] INT NOT NULL,
    [block_unit_price] DECIMAL(19,4) NOT NULL,
    [block_amount] DECIMAL(19,4) NOT NULL,
    CONSTRAINT [PK_booking_price_block] PRIMARY KEY CLUSTERED ([booking_price_block_id]),
    CONSTRAINT [CK_booking_price_block_values] CHECK (court_quantity > 0 AND block_unit_price >= 0 AND block_amount >= 0),
    CONSTRAINT [FK_booking_price_block_1] FOREIGN KEY ([booking_id])
        REFERENCES [dbo].[booking] ([booking_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_price_block_2] FOREIGN KEY ([pricing_rule_id])
        REFERENCES [dbo].[pricing_rule] ([pricing_rule_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_booking_price_block_3] FOREIGN KEY ([history_id])
        REFERENCES [dbo].[booking_history] ([booking_history_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[order_item] (
    [order_item_id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [item_kind] VARCHAR(32) NOT NULL,
    [branch_service_offering_id] BIGINT NULL,
    [coach_reservation_id] BIGINT NULL,
    [quantity] DECIMAL(12,3) NOT NULL,
    [unit_price] DECIMAL(19,4) NOT NULL,
    [line_amount] DECIMAL(19,4) NOT NULL,
    [availability_confirmed_at] DATETIME2(3) NULL,
    [confirmed_by_account_id] BIGINT NULL,
    [fulfillment_status] VARCHAR(32) NOT NULL,
    [served_at] DATETIME2(3) NULL,
    [returned_quantity] DECIMAL(12,3) NULL,
    [returned_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_order_item] PRIMARY KEY CLUSTERED ([order_item_id]),
    CONSTRAINT [CK_order_item_item_kind] CHECK (item_kind IN ('court_fee', 'coach_fee', 'rental', 'sale')),
    CONSTRAINT [CK_order_item_fulfillment_status] CHECK (fulfillment_status IN ('pending', 'confirmed', 'fulfilled', 'cancelled')),
    CONSTRAINT [CK_order_item_source] CHECK ((item_kind = 'court_fee' AND branch_service_offering_id IS NULL AND coach_reservation_id IS NULL) OR (item_kind = 'coach_fee' AND coach_reservation_id IS NOT NULL AND branch_service_offering_id IS NULL) OR (item_kind IN ('rental', 'sale') AND branch_service_offering_id IS NOT NULL AND coach_reservation_id IS NULL)),
    CONSTRAINT [CK_order_item_returned] CHECK (returned_quantity IS NULL OR (item_kind = 'rental' AND returned_quantity >= 0 AND returned_quantity <= quantity)),
    CONSTRAINT [CK_order_item_values] CHECK (quantity > 0 AND unit_price >= 0 AND line_amount >= 0),
    CONSTRAINT [FK_order_item_1] FOREIGN KEY ([order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_order_item_2] FOREIGN KEY ([branch_service_offering_id])
        REFERENCES [dbo].[branch_service_offering] ([branch_service_offering_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_order_item_3] FOREIGN KEY ([coach_reservation_id])
        REFERENCES [dbo].[coach_reservation] ([coach_reservation_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_order_item_4] FOREIGN KEY ([confirmed_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[payment_attempt] (
    [payment_attempt_id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [channel] VARCHAR(32) NOT NULL,
    [requested_amount] DECIMAL(19,4) NOT NULL,
    [request_reference] NVARCHAR(200) COLLATE Latin1_General_100_BIN2 NOT NULL,
    [provider_attempt_reference] NVARCHAR(200) COLLATE Latin1_General_100_BIN2 NULL,
    [attempt_status] VARCHAR(32) NOT NULL,
    [requested_at] DATETIME2(3) NOT NULL,
    [resolved_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_payment_attempt] PRIMARY KEY CLUSTERED ([payment_attempt_id]),
    CONSTRAINT [UQ_payment_attempt_08] UNIQUE NONCLUSTERED ([order_id], [request_reference]),
    CONSTRAINT [CK_payment_attempt_attempt_status] CHECK (attempt_status IN ('pending', 'reconciliation', 'succeeded', 'failed')),
    CONSTRAINT [CK_payment_attempt_values] CHECK (requested_amount >= 0),
    CONSTRAINT [FK_payment_attempt_1] FOREIGN KEY ([order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[financial_transaction] (
    [financial_transaction_id] BIGINT IDENTITY(1,1) NOT NULL,
    [payment_attempt_id] BIGINT NULL,
    [context_order_id] BIGINT NULL,
    [original_collection_id] BIGINT NULL,
    [approved_by_account_id] BIGINT NULL,
    [provider_scope] NVARCHAR(64) COLLATE Latin1_General_100_BIN2 NULL,
    [external_reference] NVARCHAR(200) COLLATE Latin1_General_100_BIN2 NULL,
    [flow_kind] VARCHAR(32) NOT NULL,
    [requested_refund_amount] DECIMAL(19,4) NULL,
    [amount_observed] DECIMAL(19,4) NULL,
    [currency] CHAR(3) NOT NULL,
    [verification_status] VARCHAR(32) NOT NULL,
    [reconciliation_status] VARCHAR(32) NOT NULL,
    [evidence_reference] NVARCHAR(500) NULL,
    [occurred_at] DATETIME2(3) NULL,
    [recorded_at] DATETIME2(3) NOT NULL,
    [approved_at] DATETIME2(3) NULL,
    [completed_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_financial_transaction] PRIMARY KEY CLUSTERED ([financial_transaction_id]),
    CONSTRAINT [CK_financial_transaction_flow_kind] CHECK (flow_kind IN ('receipt', 'refund')),
    CONSTRAINT [CK_financial_transaction_verification_status] CHECK (verification_status IN ('unverified', 'verified', 'rejected')),
    CONSTRAINT [CK_financial_transaction_reconciliation_status] CHECK (reconciliation_status IN ('pending', 'not_required', 'reconciled')),
    CONSTRAINT [CK_financial_transaction_flow_origin] CHECK ((flow_kind = 'receipt' AND original_collection_id IS NULL AND requested_refund_amount IS NULL) OR (flow_kind = 'refund' AND original_collection_id IS NOT NULL AND requested_refund_amount IS NOT NULL AND requested_refund_amount > 0)),
    CONSTRAINT [CK_financial_transaction_refund_completion] CHECK (flow_kind <> 'refund' OR completed_at IS NULL OR (approved_by_account_id IS NOT NULL AND approved_at IS NOT NULL AND evidence_reference IS NOT NULL AND verification_status = 'verified' AND amount_observed IS NOT NULL AND amount_observed > 0)),
    CONSTRAINT [CK_financial_transaction_values] CHECK (requested_refund_amount >= 0 AND amount_observed >= 0),
    CONSTRAINT [FK_financial_transaction_1] FOREIGN KEY ([payment_attempt_id])
        REFERENCES [dbo].[payment_attempt] ([payment_attempt_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_financial_transaction_2] FOREIGN KEY ([context_order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_financial_transaction_4] FOREIGN KEY ([approved_by_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[order_collection] (
    [order_id] BIGINT NOT NULL,
    [financial_transaction_id] BIGINT NOT NULL,
    [credited_at] DATETIME2(3) NOT NULL,
    CONSTRAINT [PK_order_collection] PRIMARY KEY CLUSTERED ([order_id]),
    CONSTRAINT [UQ_order_collection_09] UNIQUE NONCLUSTERED ([financial_transaction_id]),
    CONSTRAINT [FK_order_collection_1] FOREIGN KEY ([order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_order_collection_2] FOREIGN KEY ([financial_transaction_id])
        REFERENCES [dbo].[financial_transaction] ([financial_transaction_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[point_transaction] (
    [point_transaction_id] BIGINT IDENTITY(1,1) NOT NULL,
    [customer_account_id] BIGINT NOT NULL,
    [source_order_id] BIGINT NULL,
    [source_refund_id] BIGINT NULL,
    [point_kind] VARCHAR(32) NOT NULL,
    [point_delta] INT NOT NULL,
    [recorded_at] DATETIME2(3) NOT NULL,
    CONSTRAINT [PK_point_transaction] PRIMARY KEY CLUSTERED ([point_transaction_id]),
    CONSTRAINT [CK_point_transaction_point_kind] CHECK (point_kind IN ('award', 'redemption', 'refund_adjustment')),
    CONSTRAINT [CK_point_transaction_kind_source] CHECK ((point_kind = 'award' AND source_order_id IS NOT NULL AND source_refund_id IS NULL AND point_delta > 0) OR (point_kind = 'redemption' AND source_order_id IS NULL AND source_refund_id IS NULL AND point_delta < 0) OR (point_kind = 'refund_adjustment' AND source_refund_id IS NOT NULL AND point_delta < 0)),
    CONSTRAINT [FK_point_transaction_1] FOREIGN KEY ([customer_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_point_transaction_2] FOREIGN KEY ([source_order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_point_transaction_3] FOREIGN KEY ([source_refund_id])
        REFERENCES [dbo].[financial_transaction] ([financial_transaction_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[voucher] (
    [voucher_id] BIGINT IDENTITY(1,1) NOT NULL,
    [customer_account_id] BIGINT NOT NULL,
    [voucher_offer_id] BIGINT NOT NULL,
    [redemption_point_transaction_id] BIGINT NOT NULL,
    [redemption_request_id] UNIQUEIDENTIFIER NOT NULL,
    [issued_at] DATETIME2(3) NOT NULL,
    [expires_at] DATETIME2(3) NOT NULL,
    [discount_snapshot] DECIMAL(19,4) NOT NULL,
    CONSTRAINT [PK_voucher] PRIMARY KEY CLUSTERED ([voucher_id]),
    CONSTRAINT [UQ_voucher_10] UNIQUE NONCLUSTERED ([redemption_point_transaction_id]),
    CONSTRAINT [UQ_voucher_42] UNIQUE NONCLUSTERED ([customer_account_id], [redemption_request_id]),
    CONSTRAINT [CK_voucher_ordered_interval] CHECK (issued_at < expires_at),
    CONSTRAINT [CK_voucher_values] CHECK (discount_snapshot >= 0),
    CONSTRAINT [FK_voucher_1] FOREIGN KEY ([customer_account_id])
        REFERENCES [dbo].[account] ([account_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_voucher_2] FOREIGN KEY ([voucher_offer_id])
        REFERENCES [dbo].[voucher_offer] ([voucher_offer_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_voucher_3] FOREIGN KEY ([redemption_point_transaction_id])
        REFERENCES [dbo].[point_transaction] ([point_transaction_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[voucher_usage] (
    [voucher_usage_id] BIGINT IDENTITY(1,1) NOT NULL,
    [voucher_id] BIGINT NOT NULL,
    [order_id] BIGINT NOT NULL,
    [restored_from_refund_id] BIGINT NULL,
    [usage_status] VARCHAR(32) NOT NULL,
    [held_at] DATETIME2(3) NULL,
    [used_at] DATETIME2(3) NULL,
    [released_at] DATETIME2(3) NULL,
    [restored_at] DATETIME2(3) NULL,
    CONSTRAINT [PK_voucher_usage] PRIMARY KEY CLUSTERED ([voucher_usage_id]),
    CONSTRAINT [CK_voucher_usage_usage_status] CHECK (usage_status IN ('held', 'used', 'released', 'restored')),
    CONSTRAINT [CK_voucher_usage_restoration_source] CHECK ((usage_status = 'restored' AND restored_from_refund_id IS NOT NULL AND restored_at IS NOT NULL) OR (usage_status <> 'restored' AND restored_from_refund_id IS NULL AND restored_at IS NULL)),
    CONSTRAINT [FK_voucher_usage_1] FOREIGN KEY ([voucher_id])
        REFERENCES [dbo].[voucher] ([voucher_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_voucher_usage_2] FOREIGN KEY ([order_id])
        REFERENCES [dbo].[orders] ([order_id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_voucher_usage_3] FOREIGN KEY ([restored_from_refund_id])
        REFERENCES [dbo].[financial_transaction] ([financial_transaction_id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- The original-collection UNIQUE key must exist before adding this FK.
ALTER TABLE [dbo].[financial_transaction] WITH CHECK ADD
    CONSTRAINT [FK_financial_transaction_3] FOREIGN KEY ([original_collection_id])
        REFERENCES [dbo].[order_collection] ([financial_transaction_id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE UNIQUE NONCLUSTERED INDEX [UX_account_12]
    ON [dbo].[account] ([phone_normalized])
    WHERE phone_normalized IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_account_13]
    ON [dbo].[account] ([email_normalized])
    WHERE email_normalized IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_booking_14]
    ON [dbo].[booking] ([occurrence_id])
    WHERE occurrence_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_booking_price_block_15]
    ON [dbo].[booking_price_block] ([booking_id], [block_starts_at])
    WHERE history_id IS NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_booking_price_block_16]
    ON [dbo].[booking_price_block] ([history_id], [block_starts_at])
    WHERE history_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_orders_17]
    ON [dbo].[orders] ([booking_id])
    WHERE order_kind = 'principal' AND booking_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_point_transaction_18]
    ON [dbo].[point_transaction] ([source_order_id])
    WHERE point_kind = 'award' AND source_order_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_point_transaction_19]
    ON [dbo].[point_transaction] ([customer_account_id], [source_refund_id])
    WHERE point_kind = 'refund_adjustment' AND source_refund_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_voucher_usage_20]
    ON [dbo].[voucher_usage] ([voucher_id])
    WHERE usage_status IN ('held', 'used');

CREATE UNIQUE NONCLUSTERED INDEX [UX_voucher_usage_21]
    ON [dbo].[voucher_usage] ([order_id])
    WHERE usage_status IN ('held', 'used');

CREATE UNIQUE NONCLUSTERED INDEX [UX_voucher_usage_22]
    ON [dbo].[voucher_usage] ([restored_from_refund_id])
    WHERE restored_from_refund_id IS NOT NULL;

CREATE UNIQUE NONCLUSTERED INDEX [UX_match_result_revision_23]
    ON [dbo].[match_result_revision] ([tournament_id], [match_no])
    WHERE is_current = 1;

CREATE UNIQUE NONCLUSTERED INDEX [UX_match_progression_24]
    ON [dbo].[match_progression] ([tournament_id], [source_match_no])
    WHERE source_match_no IS NOT NULL;

CREATE NONCLUSTERED INDEX [IX_court_25]
    ON [dbo].[court] ([branch_id], [court_type_id], [court_status], [court_code]);

CREATE NONCLUSTERED INDEX [IX_court_allocation_26]
    ON [dbo].[court_allocation] ([court_id], [starts_at])
    INCLUDE ([ends_at], [allocation_status], [hold_expires_at]);

CREATE NONCLUSTERED INDEX [IX_court_allocation_27]
    ON [dbo].[court_allocation] ([booking_id])
    INCLUDE ([court_id], [starts_at], [ends_at], [allocation_status], [hold_expires_at]);

CREATE NONCLUSTERED INDEX [IX_coach_reservation_28]
    ON [dbo].[coach_reservation] ([coach_id], [starts_at])
    INCLUDE ([ends_at], [reservation_status], [hold_expires_at]);

CREATE NONCLUSTERED INDEX [IX_coach_reservation_29]
    ON [dbo].[coach_reservation] ([booking_id])
    INCLUDE ([coach_id], [reservation_status], [hold_expires_at]);

CREATE NONCLUSTERED INDEX [IX_booking_30]
    ON [dbo].[booking] ([branch_id], [starts_at])
    INCLUDE ([booking_status], [ends_at]);

CREATE NONCLUSTERED INDEX [IX_booking_history_31]
    ON [dbo].[booking_history] ([booking_id], [happened_at]);

CREATE NONCLUSTERED INDEX [IX_orders_32]
    ON [dbo].[orders] ([booking_id], [order_id]);

CREATE NONCLUSTERED INDEX [IX_order_item_33]
    ON [dbo].[order_item] ([order_id]);

CREATE NONCLUSTERED INDEX [IX_payment_attempt_34]
    ON [dbo].[payment_attempt] ([provider_attempt_reference]);

CREATE NONCLUSTERED INDEX [IX_financial_transaction_35]
    ON [dbo].[financial_transaction] ([provider_scope], [external_reference]);

CREATE NONCLUSTERED INDEX [IX_financial_transaction_36]
    ON [dbo].[financial_transaction] ([original_collection_id]);

CREATE NONCLUSTERED INDEX [IX_point_transaction_37]
    ON [dbo].[point_transaction] ([customer_account_id], [recorded_at])
    INCLUDE ([point_delta], [point_kind]);

CREATE NONCLUSTERED INDEX [IX_voucher_38]
    ON [dbo].[voucher] ([customer_account_id], [expires_at]);

CREATE NONCLUSTERED INDEX [IX_voucher_usage_39]
    ON [dbo].[voucher_usage] ([order_id], [voucher_usage_id]);

CREATE NONCLUSTERED INDEX [IX_team_member_40]
    ON [dbo].[team_member] ([tournament_id], [team_no]);

CREATE NONCLUSTERED INDEX [IX_match_team_41]
    ON [dbo].[match_team] ([tournament_id], [team_no], [match_no]);
