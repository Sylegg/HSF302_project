-- UC-009/011. A request is owned by the authenticated booking creator.
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

ALTER TABLE [dbo].[booking]
    ADD [booking_request_id] UNIQUEIDENTIFIER NULL,
        [booking_request_fingerprint] BINARY(32) NULL;
GO

ALTER TABLE [dbo].[booking] WITH CHECK ADD CONSTRAINT [CK_booking_request_fields]
    CHECK (
        ([booking_request_id] IS NULL AND [booking_request_fingerprint] IS NULL)
        OR
        ([booking_request_id] IS NOT NULL AND [booking_request_fingerprint] IS NOT NULL
         AND [created_by_account_id] IS NOT NULL)
    );

CREATE UNIQUE NONCLUSTERED INDEX [UX_booking_actor_request]
    ON [dbo].[booking] ([created_by_account_id], [booking_request_id])
    WHERE [booking_request_id] IS NOT NULL;
