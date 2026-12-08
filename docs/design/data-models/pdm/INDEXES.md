# Khóa duy nhất và chỉ mục

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

[Mục lục](README.md) · [Lược đồ](PHYSICAL_SCHEMA.md)

Các cột khóa dưới đây theo thứ tự tăng dần. UQ là UNIQUE constraint với chỉ mục nonclustered, UX là filtered unique index và IX là nonunique nonclustered index. PK clustered nằm trong từ điển. Không tạo một chỉ mục mới nếu PK hoặc UQ đã phục vụ đúng đường truy vấn. `INCLUDE` chỉ mang cột đọc lại trong đường kiểm lịch hoặc báo cáo, không tham gia tính duy nhất.

| Tên | Bảng | Loại | Khóa | Filter | INCLUDE | Đường sử dụng |
| --- | --- | --- | --- | --- | --- | --- |
| `UQ_court_01` | `court` | UQ | `branch_id, court_code` | — | — | Mã sân duy nhất trong chi nhánh |
| `UQ_operating_hours_02` | `operating_hours` | UQ | `branch_id, weekday, opens_at, closes_at` | — | — | Chặn bản ghi giờ mở cửa trùng chính xác |
| `UQ_pricing_rule_03` | `pricing_rule` | UQ | `branch_id, court_type_id, day_group, starts_at, ends_at, effective_from` | — | — | Phiên biểu giá cùng khung và ngày bắt đầu |
| `UQ_recurring_slot_04` | `recurring_slot` | UQ | `series_id, weekday, starts_at, ends_at` | — | — | Ô lịch gốc duy nhất trong chuỗi |
| `UQ_recurring_occurrence_05` | `recurring_occurrence` | UQ | `slot_id, original_play_date, original_starts_at, original_ends_at` | — | — | Khóa định danh buổi gốc |
| `UQ_branch_service_offering_06` | `branch_service_offering` | UQ | `branch_id, service_id` | — | — | Chào dịch vụ hiện hành |
| `UQ_coach_availability_07` | `coach_availability` | UQ | `coach_id, weekday, starts_at, ends_at` | — | — | Lịch HLV trùng chính xác |
| `UQ_payment_attempt_08` | `payment_attempt` | UQ | `order_id, request_reference` | — | — | Khóa idempotency nội bộ khi tạo lần thử |
| `UQ_order_collection_09` | `order_collection` | UQ | `financial_transaction_id` | — | — | Một giao dịch chỉ ghi thu một lần và là đích FK hoàn tiền |
| `UQ_voucher_10` | `voucher` | UQ | `redemption_point_transaction_id` | — | — | Mỗi bút toán đổi cấp tối đa một voucher |
| `UQ_voucher_42` | `voucher` | UQ | `customer_account_id, redemption_request_id` | — | — | Tra kết quả đổi điểm khi phát lại yêu cầu theo BR-029 |
| `UQ_match_team_11` | `match_team` | UQ | `tournament_id, match_no, team_no` | — | — | Cùng đội tại hai vị trí của một trận bị chặn |
| `UX_account_12` | `account` | UX | `phone_normalized` | `phone_normalized IS NOT NULL` | — | Đăng nhập và kiểm số chuẩn hóa |
| `UX_account_13` | `account` | UX | `email_normalized` | `email_normalized IS NOT NULL` | — | Tìm email xác minh hoặc khôi phục |
| `UX_booking_14` | `booking` | UX | `occurrence_id` | `occurrence_id IS NOT NULL` | — | Mỗi buổi gốc có tối đa một Booking |
| `UX_booking_price_block_15` | `booking_price_block` | UX | `booking_id, block_starts_at` | `history_id IS NULL` | — | Snapshot ban đầu |
| `UX_booking_price_block_16` | `booking_price_block` | UX | `history_id, block_starts_at` | `history_id IS NOT NULL` | — | Snapshot của từng lần đổi |
| `UX_orders_17` | `orders` | UX | `booking_id` | `order_kind = 'principal' AND booking_id IS NOT NULL` | — | Tối đa một Order chính |
| `UX_point_transaction_18` | `point_transaction` | UX | `source_order_id` | `point_kind = 'award' AND source_order_id IS NOT NULL` | — | Cộng điểm một lần theo Order |
| `UX_point_transaction_19` | `point_transaction` | UX | `customer_account_id, source_refund_id` | `point_kind = 'refund_adjustment' AND source_refund_id IS NOT NULL` | — | Điều chỉnh một lần theo Customer và nguồn hoàn |
| `UX_voucher_usage_20` | `voucher_usage` | UX | `voucher_id` | `usage_status IN ('held', 'used')` | — | Một lượt giữ hoặc dùng còn hiệu lực trên voucher |
| `UX_voucher_usage_21` | `voucher_usage` | UX | `order_id` | `usage_status IN ('held', 'used')` | — | Một voucher giữ hoặc dùng trên Order |
| `UX_voucher_usage_22` | `voucher_usage` | UX | `restored_from_refund_id` | `restored_from_refund_id IS NOT NULL` | — | Nguồn hoàn đã áp dụng khôi phục cho voucher của Order |
| `UX_match_result_revision_23` | `match_result_revision` | UX | `tournament_id, match_no` | `is_current = 1` | — | Tối đa một revision hiện hành |
| `UX_match_progression_24` | `match_progression` | UX | `tournament_id, source_match_no` | `source_match_no IS NOT NULL` | — | Mỗi trận nguồn đi tối đa một nhánh |
| `IX_court_25` | `court` | IX | `branch_id, court_type_id, court_status, court_code` | — | — | Tìm sân theo loại và chi nhánh |
| `IX_court_allocation_26` | `court_allocation` | IX | `court_id, starts_at` | — | `ends_at, allocation_status, hold_expires_at` | Tìm giao khoảng trong lịch sân |
| `IX_court_allocation_27` | `court_allocation` | IX | `booking_id` | — | `court_id, starts_at, ends_at, allocation_status, hold_expires_at` | Tìm phân bổ khi đổi hoặc hết giữ |
| `IX_coach_reservation_28` | `coach_reservation` | IX | `coach_id, starts_at` | — | `ends_at, reservation_status, hold_expires_at` | Tìm giao khoảng lịch HLV |
| `IX_coach_reservation_29` | `coach_reservation` | IX | `booking_id` | — | `coach_id, reservation_status, hold_expires_at` | Tìm lượt HLV khi chuyển trạng thái Booking |
| `IX_booking_30` | `booking` | IX | `branch_id, starts_at` | — | `booking_status, ends_at` | Lịch vận hành theo chi nhánh |
| `IX_booking_history_31` | `booking_history` | IX | `booking_id, happened_at` | — | — | Dòng thời gian Booking |
| `IX_orders_32` | `orders` | IX | `booking_id, order_id` | — | — | Đọc Order chính và bổ sung |
| `IX_order_item_33` | `order_item` | IX | `order_id` | — | — | Đọc khoản tiền và hoàn tất phục vụ |
| `IX_payment_attempt_34` | `payment_attempt` | IX | `provider_attempt_reference` | — | — | Tìm ứng viên để đối chiếu lần thử |
| `IX_financial_transaction_35` | `financial_transaction` | IX | `provider_scope, external_reference` | — | — | Đối soát bằng tham chiếu ngoài |
| `IX_financial_transaction_36` | `financial_transaction` | IX | `original_collection_id` | — | — | Kiểm trần và tổng hoàn từ khoản thu gốc |
| `IX_point_transaction_37` | `point_transaction` | IX | `customer_account_id, recorded_at` | — | `point_delta, point_kind` | Tra sổ và tính số dư từ các bút toán |
| `IX_voucher_38` | `voucher` | IX | `customer_account_id, expires_at` | — | — | Tìm voucher của Customer còn hạn |
| `IX_voucher_usage_39` | `voucher_usage` | IX | `order_id, voucher_usage_id` | — | — | Đọc lịch sử kể cả lượt đã trả hoặc khôi phục |
| `IX_team_member_40` | `team_member` | IX | `tournament_id, team_no` | — | — | Đọc hai thành viên của đội |
| `IX_match_team_41` | `match_team` | IX | `tournament_id, team_no, match_no` | — | — | Tra xung đột lịch đội và người chơi trong giải |


Các filter dùng so sánh trực tiếp, `IN`, `IS NULL` hoặc `IS NOT NULL`. Thời hạn tính trong transaction, không đưa đồng hồ vào filter. Khi truy vấn designed để dùng filtered index, xác minh execution plan với tham số thật. Với filter `history_id IS NULL`, kiểm thử truy vấn và cân nhắc INCLUDE `history_id` nếu optimizer không dùng chỉ mục. Duy trì các SET options của SQL Server cho tạo, sửa dữ liệu và sử dụng filtered index, gồm ANSI_NULLS, ANSI_PADDING, ANSI_WARNINGS, ARITHABORT, CONCAT_NULL_YIELDS_NULL, QUOTED_IDENTIFIER bật và NUMERIC_ROUNDABORT tắt.

Đích FK chỉ là PK hoặc UQ không lọc có cột đúng thứ tự. Filtered indexes không bảo đảm số lượng tối thiểu. Tham chiếu ngoài hiện dùng IX thường. Khi có hợp đồng xác định namespace và tính duy nhất, đưa UQ/UX cho tham chiếu ngoài qua review. Trước đó dùng khóa nội bộ và khóa Order cho tác động nghiệp vụ, giữ bằng chứng mơ hồ để đối soát.

[Microsoft Learn · CREATE INDEX](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-index-transact-sql?view=sql-server-ver16) · [Microsoft Learn · Filtered indexes](https://learn.microsoft.com/en-us/sql/relational-databases/indexes/create-filtered-indexes?view=sql-server-ver16)
