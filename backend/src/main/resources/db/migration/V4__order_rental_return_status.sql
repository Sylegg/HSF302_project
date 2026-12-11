ALTER TABLE [dbo].[order_item]
    DROP CONSTRAINT [CK_order_item_fulfillment_status];
GO

ALTER TABLE [dbo].[order_item] WITH CHECK ADD CONSTRAINT [CK_order_item_fulfillment_status]
    CHECK (fulfillment_status IN ('pending', 'confirmed', 'fulfilled', 'partially_returned', 'returned', 'cancelled'));
