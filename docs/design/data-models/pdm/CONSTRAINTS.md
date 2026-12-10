# Ràng buộc vật lý và kiểm tra nghiệp vụ

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

[Mục lục](README.md) · [Lược đồ](PHYSICAL_SCHEMA.md) · [Khóa và chỉ mục](INDEXES.md) · [Truy vết LDM](TRACEABILITY.md)

SQL Server chấp nhận CHECK nếu biểu thức trả TRUE hoặc UNKNOWN. Cột bắt buộc trong từ điển dùng `NOT NULL`. Các nhánh yêu cầu cột tùy chọn có giá trị kiểm `IS NOT NULL` tường minh. So sánh giới hạn đơn cột trên giá trị tùy chọn cho phép NULL nếu được nêu trong từ điển. FK ghép tùy chọn có thể bỏ qua kiểm tra nếu có thành phần NULL. Match của Allocation có CHECK cặp riêng. Ở Match Progression, `tournament_id` luôn bắt buộc và CHECK yêu cầu đúng một trong hai loại nguồn.

Bộ mã dưới đây là biểu diễn vật lý đề xuất của vòng đời đã truy vết, gồm mã kỹ thuật cho bước chờ/giữ. Sự tồn tại của mã trạng thái không cấp quyền thực hiện chuyển trạng thái. Purpose OTP tách đăng ký và phục hồi. Kênh thanh toán, loại Booking History và định dạng tham chiếu ngoài giữ khả năng mở rộng theo provider hoặc sự kiện, được kiểm ở service. Biên ngày kết thúc hiệu lực của biểu giá cần chốt theo OQ-002 trước khi dùng cho cấu hình giá thực tế. CHECK giữ thứ tự ngày và cho phép biểu giá chỉ có ngày bắt đầu. `source_kind` nhận `online` hoặc `walk_in`; tạo lịch tại sân qua Staff giữ tác nhân và có thể giữ Customer nếu đã nhận diện.

| CHECK | Bảng | Biểu thức đặc tả |
| --- | --- | --- |
| `CK_account_role` | `account` | `role IN ('admin', 'staff', 'customer')` |
| `CK_account_account_status` | `account` | `account_status IN ('pending_verification', 'active', 'locked')` |
| `CK_account_verification_purpose` | `account_verification` | `purpose IN ('registration', 'password_reset')` |
| `CK_branch_operating_status` | `branch` | `operating_status IN ('active', 'inactive')` |
| `CK_court_court_status` | `court` | `court_status IN ('active', 'inactive')` |
| `CK_pricing_rule_day_group` | `pricing_rule` | `day_group IN ('weekday', 'weekend')` |
| `CK_maintenance_maintenance_status` | `maintenance` | `maintenance_status IN ('scheduled', 'in_progress', 'completed', 'cancelled')` |
| `CK_court_allocation_allocation_status` | `court_allocation` | `allocation_status IN ('pending', 'held', 'allocated', 'rejected', 'in_use', 'released', 'expired')` |
| `CK_booking_booking_status` | `booking` | `booking_status IN ('requested', 'held', 'confirmed', 'rejected', 'expired', 'checked_in', 'completed', 'no_show', 'cancelled')` |
| `CK_booking_collection_mode` | `booking` | `collection_mode IN ('online', 'at_venue')` |
| `CK_booking_source_kind` | `booking` | `source_kind IN ('online', 'walk_in')` |
| `CK_recurring_series_series_status` | `recurring_series` | `series_status IN ('requested', 'confirmed', 'cancelled', 'completed')` |
| `CK_recurring_occurrence_occurrence_status` | `recurring_occurrence` | `occurrence_status IN ('scheduled', 'cancelled', 'completed')` |
| `CK_orders_order_kind` | `orders` | `order_kind IN ('principal', 'additional', 'standalone')` |
| `CK_orders_order_status` | `orders` | `order_status IN ('draft', 'awaiting_collection', 'collected', 'completed', 'cancelled')` |
| `CK_order_item_item_kind` | `order_item` | `item_kind IN ('court_fee', 'coach_fee', 'rental', 'sale')` |
| `CK_order_item_fulfillment_status` | `order_item` | `fulfillment_status IN ('pending', 'confirmed', 'fulfilled', 'cancelled')` |
| `CK_service_service_kind` | `service` | `service_kind IN ('rental', 'sale')` |
| `CK_branch_service_offering_availability_status` | `branch_service_offering` | `availability_status IN ('available', 'unavailable')` |
| `CK_coach_coach_status` | `coach` | `coach_status IN ('active', 'inactive')` |
| `CK_coach_reservation_reservation_status` | `coach_reservation` | `reservation_status IN ('requested', 'held', 'confirmed', 'rejected', 'expired', 'completed', 'cancelled')` |
| `CK_payment_attempt_attempt_status` | `payment_attempt` | `attempt_status IN ('pending', 'reconciliation', 'succeeded', 'failed')` |
| `CK_financial_transaction_flow_kind` | `financial_transaction` | `flow_kind IN ('receipt', 'refund')` |
| `CK_financial_transaction_verification_status` | `financial_transaction` | `verification_status IN ('unverified', 'verified', 'rejected')` |
| `CK_financial_transaction_reconciliation_status` | `financial_transaction` | `reconciliation_status IN ('pending', 'not_required', 'reconciled')` |
| `CK_point_transaction_point_kind` | `point_transaction` | `point_kind IN ('award', 'redemption', 'refund_adjustment')` |
| `CK_voucher_offer_offer_status` | `voucher_offer` | `offer_status IN ('active', 'inactive')` |
| `CK_voucher_usage_usage_status` | `voucher_usage` | `usage_status IN ('held', 'used', 'released', 'restored')` |
| `CK_tournament_tournament_status` | `tournament` | `tournament_status IN ('draft', 'registration_open', 'registration_closed', 'in_progress', 'completed', 'cancelled')` |
| `CK_team_registration_status` | `team` | `registration_status IN ('received', 'confirmed', 'rejected', 'withdrawn', 'participation_ended')` |
| `CK_tournament_matches_match_status` | `tournament_matches` | `match_status IN ('unscheduled', 'scheduled', 'in_play', 'result_recorded', 'finalized', 'cancelled')` |
| `CK_account_role_branch` | `account` | `(role = 'staff' AND staff_branch_id IS NOT NULL) OR (role IN ('admin', 'customer') AND staff_branch_id IS NULL)` |
| `CK_account_customer_phone` | `account` | `role <> 'customer' OR account_status <> 'active' OR (phone_normalized IS NOT NULL AND LEN(phone_normalized) > 0)` |
| `CK_account_verification_window` | `account_verification` | `expires_at > issued_at AND (consumed_at IS NULL OR (consumed_at >= issued_at AND consumed_at < expires_at))` |
| `CK_account_verification_reset_owner` | `account_verification` | `purpose <> 'password_reset' OR account_id IS NOT NULL` |
| `CK_court_allocation_match_pair` | `court_allocation` | `(match_tournament_id IS NULL AND match_no IS NULL) OR (match_tournament_id IS NOT NULL AND match_no IS NOT NULL)` |
| `CK_court_allocation_one_owner` | `court_allocation` | `(CASE WHEN booking_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN maintenance_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN match_tournament_id IS NOT NULL THEN 1 ELSE 0 END) = 1` |
| `CK_court_allocation_hold` | `court_allocation` | `allocation_status <> 'held' OR (booking_id IS NOT NULL AND hold_expires_at IS NOT NULL AND hold_expires_at <= starts_at)` |
| `CK_booking_walk_in` | `booking` | `source_kind <> 'walk_in' OR (walk_in_name IS NOT NULL AND LEN(walk_in_name) > 0 AND walk_in_phone IS NOT NULL AND LEN(walk_in_phone) > 0)` |
| `CK_pricing_rule_effective_bounds` | `pricing_rule` | `effective_until IS NULL OR effective_until >= effective_from` |
| `CK_recurring_series_period` | `recurring_series` | `period_end >= period_start` |
| `CK_orders_booking_kind` | `orders` | `(order_kind IN ('principal', 'additional') AND booking_id IS NOT NULL) OR (order_kind = 'standalone' AND booking_id IS NULL)` |
| `CK_order_item_source` | `order_item` | `(item_kind = 'court_fee' AND branch_service_offering_id IS NULL AND coach_reservation_id IS NULL) OR (item_kind = 'coach_fee' AND coach_reservation_id IS NOT NULL AND branch_service_offering_id IS NULL) OR (item_kind IN ('rental', 'sale') AND branch_service_offering_id IS NOT NULL AND coach_reservation_id IS NULL)` |
| `CK_order_item_returned` | `order_item` | `returned_quantity IS NULL OR (item_kind = 'rental' AND returned_quantity >= 0 AND returned_quantity <= quantity)` |
| `CK_coach_reservation_hold` | `coach_reservation` | `reservation_status <> 'held' OR (hold_expires_at IS NOT NULL AND hold_expires_at <= starts_at)` |
| `CK_financial_transaction_flow_origin` | `financial_transaction` | `(flow_kind = 'receipt' AND original_collection_id IS NULL AND requested_refund_amount IS NULL) OR (flow_kind = 'refund' AND original_collection_id IS NOT NULL AND requested_refund_amount IS NOT NULL AND requested_refund_amount > 0)` |
| `CK_financial_transaction_refund_completion` | `financial_transaction` | `flow_kind <> 'refund' OR completed_at IS NULL OR (approved_by_account_id IS NOT NULL AND approved_at IS NOT NULL AND evidence_reference IS NOT NULL AND verification_status = 'verified' AND amount_observed IS NOT NULL AND amount_observed > 0)` |
| `CK_point_transaction_kind_source` | `point_transaction` | `(point_kind = 'award' AND source_order_id IS NOT NULL AND source_refund_id IS NULL AND point_delta > 0) OR (point_kind = 'redemption' AND source_order_id IS NULL AND source_refund_id IS NULL AND point_delta < 0) OR (point_kind = 'refund_adjustment' AND source_refund_id IS NOT NULL AND point_delta < 0)` |
| `CK_voucher_usage_restoration_source` | `voucher_usage` | `(usage_status = 'restored' AND restored_from_refund_id IS NOT NULL AND restored_at IS NOT NULL) OR (usage_status <> 'restored' AND restored_from_refund_id IS NULL AND restored_at IS NULL)` |
| `CK_match_progression_source` | `match_progression` | `(source_match_no IS NOT NULL AND bye_team_no IS NULL AND source_match_no <> target_match_no) OR (source_match_no IS NULL AND bye_team_no IS NOT NULL)` |
| `CK_operating_hours_ordered_interval` | `operating_hours` | `opens_at < closes_at` |
| `CK_pricing_rule_ordered_interval` | `pricing_rule` | `starts_at < ends_at` |
| `CK_court_allocation_ordered_interval` | `court_allocation` | `starts_at < ends_at` |
| `CK_booking_ordered_interval` | `booking` | `starts_at < ends_at` |
| `CK_recurring_slot_ordered_interval` | `recurring_slot` | `starts_at < ends_at` |
| `CK_recurring_occurrence_ordered_interval` | `recurring_occurrence` | `original_starts_at < original_ends_at` |
| `CK_coach_availability_ordered_interval` | `coach_availability` | `starts_at < ends_at` |
| `CK_coach_reservation_ordered_interval` | `coach_reservation` | `starts_at < ends_at` |
| `CK_voucher_ordered_interval` | `voucher` | `issued_at < expires_at` |
| `CK_tournament_optional_interval` | `tournament` | `(registration_opens_at IS NULL AND registration_closes_at IS NULL) OR (registration_opens_at IS NOT NULL AND registration_closes_at IS NOT NULL AND registration_opens_at < registration_closes_at)` |
| `CK_tournament_matches_optional_interval` | `tournament_matches` | `(scheduled_start IS NULL AND scheduled_end IS NULL) OR (scheduled_start IS NOT NULL AND scheduled_end IS NOT NULL AND scheduled_start < scheduled_end)` |
| `CK_account_verification_values` | `account_verification` | `failed_attempts >= 0 AND resend_count >= 0` |
| `CK_operating_hours_values` | `operating_hours` | `weekday BETWEEN 1 AND 7` |
| `CK_pricing_rule_values` | `pricing_rule` | `block_price >= 0` |
| `CK_court_allocation_values` | `court_allocation` | `match_no > 0` |
| `CK_booking_values` | `booking` | `requested_court_count > 0 AND confirmed_total >= 0` |
| `CK_booking_history_values` | `booking_history` | `price_before >= 0 AND price_after >= 0` |
| `CK_booking_price_block_values` | `booking_price_block` | `court_quantity > 0 AND block_unit_price >= 0 AND block_amount >= 0` |
| `CK_recurring_series_values` | `recurring_series` | `court_quantity > 0` |
| `CK_recurring_slot_values` | `recurring_slot` | `weekday BETWEEN 1 AND 7` |
| `CK_orders_values` | `orders` | `amount_due >= 0` |
| `CK_order_item_values` | `order_item` | `quantity > 0 AND unit_price >= 0 AND line_amount >= 0` |
| `CK_branch_service_offering_values` | `branch_service_offering` | `unit_price >= 0` |
| `CK_coach_values` | `coach` | `current_hourly_price >= 0` |
| `CK_coach_availability_values` | `coach_availability` | `weekday BETWEEN 1 AND 7` |
| `CK_coach_reservation_values` | `coach_reservation` | `hourly_price_snapshot >= 0 AND confirmed_fee >= 0` |
| `CK_payment_attempt_values` | `payment_attempt` | `requested_amount >= 0` |
| `CK_financial_transaction_values` | `financial_transaction` | `requested_refund_amount >= 0 AND amount_observed >= 0` |
| `CK_voucher_offer_values` | `voucher_offer` | `points_required > 0 AND discount_amount >= 0 AND min_order_amount >= 0` |
| `CK_voucher_values` | `voucher` | `discount_snapshot >= 0` |
| `CK_tournament_values` | `tournament` | `team_capacity > 0` |
| `CK_team_values` | `team` | `team_no > 0` |
| `CK_team_member_values` | `team_member` | `team_no > 0` |
| `CK_tournament_matches_values` | `tournament_matches` | `match_no > 0 AND round_no > 0` |
| `CK_match_team_values` | `match_team` | `match_no > 0 AND team_slot IN (1, 2) AND team_no > 0` |
| `CK_match_result_revision_values` | `match_result_revision` | `match_no > 0 AND revision_no > 0 AND winner_team_no > 0` |
| `CK_match_progression_values` | `match_progression` | `target_match_no > 0 AND target_slot IN (1, 2) AND source_match_no > 0 AND bye_team_no > 0` |


## Kiểm tra ngoài CHECK

- Xác minh FK nghiệp vụ cùng ngữ cảnh sau khi khóa: Booking, Order, snapshot, Branch, Court Type, Customer, Tournament, đội thắng có trong cặp đấu. Cột FK giữ sự tồn tại của đích.
- Khoản thu khớp tiền, đơn vị và Order phải có xác minh. Điều kiện áp dụng ở transaction ghi `order_collection`. Vẫn giữ Financial Transaction sai tham chiếu/sai tiền/chưa xác minh để đối soát. Hoàn phải theo khoản thu gốc và được phê duyệt. Cộng điểm, điều chỉnh và voucher dùng đúng Customer, đúng Order nguồn và quy tắc đủ điều kiện đã duyệt.
- Booking online dùng hạn giữ chung tính từ mốc tạo và giờ bắt đầu theo BR-045. Chỉ ghi thu hợp lệ để xác nhận khi toàn bộ lượt giữ còn hiệu lực. Chuyển sân, HLV, Booking và voucher cùng commit. Đổi điểm dùng `UQ_voucher_42` và khóa Account để tra yêu cầu cũ, so `voucher_offer_id` trước khi ghi bút toán. Với đặt lặp, kiểm cả lịch đã lưu và xung đột trong cùng nhóm buổi đang ghi.
- Lịch hoạt động, khung 30 phút, thời lượng tối thiểu 60 phút cho sân, xung đột biểu giá theo khoảng hiệu lực, và phạm vi lượt thuê HLV được kiểm khi ghi dưới khóa phù hợp. Có thể lưu lịch cũ bất hoạt để tra cứu. Khóa duy nhất trên tổ hợp nghiệp vụ chặn bản sao giống hệt, còn logic giao nhau được kiểm riêng.
- Kiểm role và Branch ở server trước khi thao tác và khi đọc dữ liệu nhạy cảm. Xác minh trạng thái tài khoản của phiên hiện có, OTP dùng một lần, kiểm hạn/giới hạn trong thao tác nguyên tử, và chỉ khôi phục tới email đã xác minh. Team đủ hai người khác nhau có role Customer ngay khi xác nhận, nhập đội và nhập thành viên cùng transaction.
- Chỉ cập nhật bản ghi hiện hành hoặc nối lịch sử theo luồng đã duyệt. Giữ snapshot giá, bản thu/hoàn, Voucher Usage, Point Transaction, Allocation cũ và Match Result Revision. Cơ chế xóa hoặc lưu giữ vật lý theo yêu cầu dữ liệu được giao riêng.
