# Truy vết LDM và đối chiếu kịch bản

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

[Mục lục](README.md) · [LDM Traceability](../ldm/TRACEABILITY.md) · [LDM Constraints](../ldm/CONSTRAINTS.md)

## 36 quan hệ và 36 PK

| LDM | Bảng vật lý | PK | Số FK |
| --- | --- | --- | --- |
| L-01 | `account` | `PK_account` `account_id` | 1 |
| L-02 | `account_verification` | `PK_account_verification` `verification_id` | 1 |
| L-03 | `branch` | `PK_branch` `branch_id` | 0 |
| L-04 | `court_type` | `PK_court_type` `court_type_id` | 0 |
| L-05 | `court` | `PK_court` `court_id` | 2 |
| L-06 | `operating_hours` | `PK_operating_hours` `operating_hours_id` | 1 |
| L-07 | `pricing_rule` | `PK_pricing_rule` `pricing_rule_id` | 2 |
| L-08 | `maintenance` | `PK_maintenance` `maintenance_id` | 1 |
| L-09 | `court_allocation` | `PK_court_allocation` `allocation_id` | 4 |
| L-10 | `booking` | `PK_booking` `booking_id` | 5 |
| L-11 | `booking_history` | `PK_booking_history` `booking_history_id` | 2 |
| L-12 | `booking_price_block` | `PK_booking_price_block` `booking_price_block_id` | 3 |
| L-13 | `recurring_series` | `PK_recurring_series` `series_id` | 3 |
| L-14 | `recurring_slot` | `PK_recurring_slot` `slot_id` | 1 |
| L-15 | `recurring_occurrence` | `PK_recurring_occurrence` `occurrence_id` | 1 |
| L-16 | `orders` | `PK_orders` `order_id` | 4 |
| L-17 | `order_item` | `PK_order_item` `order_item_id` | 4 |
| L-18 | `service` | `PK_service` `service_id` | 0 |
| L-19 | `branch_service_offering` | `PK_branch_service_offering` `branch_service_offering_id` | 2 |
| L-20 | `coach` | `PK_coach` `coach_id` | 1 |
| L-21 | `coach_availability` | `PK_coach_availability` `coach_availability_id` | 1 |
| L-22 | `coach_reservation` | `PK_coach_reservation` `coach_reservation_id` | 2 |
| L-23 | `payment_attempt` | `PK_payment_attempt` `payment_attempt_id` | 1 |
| L-24 | `financial_transaction` | `PK_financial_transaction` `financial_transaction_id` | 4 |
| L-25 | `order_collection` | `PK_order_collection` `order_id` | 2 |
| L-26 | `point_transaction` | `PK_point_transaction` `point_transaction_id` | 3 |
| L-27 | `voucher_offer` | `PK_voucher_offer` `voucher_offer_id` | 0 |
| L-28 | `voucher` | `PK_voucher` `voucher_id` | 3 |
| L-29 | `voucher_usage` | `PK_voucher_usage` `voucher_usage_id` | 3 |
| L-30 | `tournament` | `PK_tournament` `tournament_id` | 2 |
| L-31 | `team` | `PK_team` `tournament_id`, `team_no` | 2 |
| L-32 | `team_member` | `PK_team_member` `tournament_id`, `customer_account_id` | 2 |
| L-33 | `tournament_matches` | `PK_tournament_matches` `tournament_id`, `match_no` | 1 |
| L-34 | `match_team` | `PK_match_team` `tournament_id`, `match_no`, `team_slot` | 2 |
| L-35 | `match_result_revision` | `PK_match_result_revision` `tournament_id`, `match_no`, `revision_no` | 3 |
| L-36 | `match_progression` | `PK_match_progression` `tournament_id`, `target_match_no`, `target_slot` | 3 |

## 72 FK

Hai cột lực lượng cho biết số đích trên mỗi nguồn, và số nguồn trên mỗi đích. Quan hệ phụ thuộc điều kiện có thể chặt hơn trong luồng nghiệp vụ. Tên bảng và cột nguồn/đích lấy từ [lược đồ vật lý](PHYSICAL_SCHEMA.md).

| LDM nguồn | FK | Nguồn | Đích | Đích/nguồn | Nguồn/đích |
| --- | --- | --- | --- | --- | --- |
| L-01 | `FK_account_1` | `account(staff_branch_id)` | `branch(branch_id)` | 0..1 | 0..* |
| L-02 | `FK_account_verification_1` | `account_verification(account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-05 | `FK_court_1` | `court(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-05 | `FK_court_2` | `court(court_type_id)` | `court_type(court_type_id)` | 1 | 0..* |
| L-06 | `FK_operating_hours_1` | `operating_hours(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-07 | `FK_pricing_rule_1` | `pricing_rule(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-07 | `FK_pricing_rule_2` | `pricing_rule(court_type_id)` | `court_type(court_type_id)` | 1 | 0..* |
| L-08 | `FK_maintenance_1` | `maintenance(created_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-09 | `FK_court_allocation_1` | `court_allocation(court_id)` | `court(court_id)` | 1 | 0..* |
| L-09 | `FK_court_allocation_2` | `court_allocation(booking_id)` | `booking(booking_id)` | 0..1 | 0..* |
| L-09 | `FK_court_allocation_3` | `court_allocation(maintenance_id)` | `maintenance(maintenance_id)` | 0..1 | 0..* |
| L-09 | `FK_court_allocation_4` | `court_allocation(match_tournament_id, match_no)` | `tournament_matches(tournament_id, match_no)` | 0..1 | 0..* |
| L-10 | `FK_booking_1` | `booking(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-10 | `FK_booking_2` | `booking(court_type_id)` | `court_type(court_type_id)` | 1 | 0..* |
| L-10 | `FK_booking_3` | `booking(occurrence_id)` | `recurring_occurrence(occurrence_id)` | 0..1 | 0..1 |
| L-10 | `FK_booking_4` | `booking(customer_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-10 | `FK_booking_5` | `booking(created_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-11 | `FK_booking_history_1` | `booking_history(booking_id)` | `booking(booking_id)` | 1 | 0..* |
| L-11 | `FK_booking_history_2` | `booking_history(actor_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-12 | `FK_booking_price_block_1` | `booking_price_block(booking_id)` | `booking(booking_id)` | 1 | 0..* |
| L-12 | `FK_booking_price_block_2` | `booking_price_block(pricing_rule_id)` | `pricing_rule(pricing_rule_id)` | 0..1 | 0..* |
| L-12 | `FK_booking_price_block_3` | `booking_price_block(history_id)` | `booking_history(booking_history_id)` | 0..1 | 0..* |
| L-13 | `FK_recurring_series_1` | `recurring_series(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-13 | `FK_recurring_series_2` | `recurring_series(court_type_id)` | `court_type(court_type_id)` | 1 | 0..* |
| L-13 | `FK_recurring_series_3` | `recurring_series(requested_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-14 | `FK_recurring_slot_1` | `recurring_slot(series_id)` | `recurring_series(series_id)` | 1 | 0..* |
| L-15 | `FK_recurring_occurrence_1` | `recurring_occurrence(slot_id)` | `recurring_slot(slot_id)` | 1 | 0..* |
| L-16 | `FK_orders_1` | `orders(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-16 | `FK_orders_2` | `orders(booking_id)` | `booking(booking_id)` | 0..1 | 0..* |
| L-16 | `FK_orders_3` | `orders(customer_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-16 | `FK_orders_4` | `orders(created_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-17 | `FK_order_item_1` | `order_item(order_id)` | `orders(order_id)` | 1 | 0..* |
| L-17 | `FK_order_item_2` | `order_item(branch_service_offering_id)` | `branch_service_offering(branch_service_offering_id)` | 0..1 | 0..* |
| L-17 | `FK_order_item_3` | `order_item(coach_reservation_id)` | `coach_reservation(coach_reservation_id)` | 0..1 | 0..* |
| L-17 | `FK_order_item_4` | `order_item(confirmed_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-19 | `FK_branch_service_offering_1` | `branch_service_offering(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-19 | `FK_branch_service_offering_2` | `branch_service_offering(service_id)` | `service(service_id)` | 1 | 0..* |
| L-20 | `FK_coach_1` | `coach(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-21 | `FK_coach_availability_1` | `coach_availability(coach_id)` | `coach(coach_id)` | 1 | 0..* |
| L-22 | `FK_coach_reservation_1` | `coach_reservation(coach_id)` | `coach(coach_id)` | 1 | 0..* |
| L-22 | `FK_coach_reservation_2` | `coach_reservation(booking_id)` | `booking(booking_id)` | 1 | 0..* |
| L-23 | `FK_payment_attempt_1` | `payment_attempt(order_id)` | `orders(order_id)` | 1 | 0..* |
| L-24 | `FK_financial_transaction_1` | `financial_transaction(payment_attempt_id)` | `payment_attempt(payment_attempt_id)` | 0..1 | 0..* |
| L-24 | `FK_financial_transaction_2` | `financial_transaction(context_order_id)` | `orders(order_id)` | 0..1 | 0..* |
| L-24 | `FK_financial_transaction_3` | `financial_transaction(original_collection_id)` | `order_collection(financial_transaction_id)` | 0..1 | 0..* |
| L-24 | `FK_financial_transaction_4` | `financial_transaction(approved_by_account_id)` | `account(account_id)` | 0..1 | 0..* |
| L-25 | `FK_order_collection_1` | `order_collection(order_id)` | `orders(order_id)` | 1 | 0..1 |
| L-25 | `FK_order_collection_2` | `order_collection(financial_transaction_id)` | `financial_transaction(financial_transaction_id)` | 1 | 0..1 |
| L-26 | `FK_point_transaction_1` | `point_transaction(customer_account_id)` | `account(account_id)` | 1 | 0..* |
| L-26 | `FK_point_transaction_2` | `point_transaction(source_order_id)` | `orders(order_id)` | 0..1 | 0..* |
| L-26 | `FK_point_transaction_3` | `point_transaction(source_refund_id)` | `financial_transaction(financial_transaction_id)` | 0..1 | 0..* |
| L-28 | `FK_voucher_1` | `voucher(customer_account_id)` | `account(account_id)` | 1 | 0..* |
| L-28 | `FK_voucher_2` | `voucher(voucher_offer_id)` | `voucher_offer(voucher_offer_id)` | 1 | 0..* |
| L-28 | `FK_voucher_3` | `voucher(redemption_point_transaction_id)` | `point_transaction(point_transaction_id)` | 1 | 0..1 |
| L-29 | `FK_voucher_usage_1` | `voucher_usage(voucher_id)` | `voucher(voucher_id)` | 1 | 0..* |
| L-29 | `FK_voucher_usage_2` | `voucher_usage(order_id)` | `orders(order_id)` | 1 | 0..* |
| L-29 | `FK_voucher_usage_3` | `voucher_usage(restored_from_refund_id)` | `financial_transaction(financial_transaction_id)` | 0..1 | 0..* |
| L-30 | `FK_tournament_1` | `tournament(branch_id)` | `branch(branch_id)` | 1 | 0..* |
| L-30 | `FK_tournament_2` | `tournament(created_by_account_id)` | `account(account_id)` | 1 | 0..* |
| L-31 | `FK_team_1` | `team(tournament_id)` | `tournament(tournament_id)` | 1 | 0..* |
| L-31 | `FK_team_2` | `team(submitted_by_account_id)` | `account(account_id)` | 1 | 0..* |
| L-32 | `FK_team_member_1` | `team_member(tournament_id, team_no)` | `team(tournament_id, team_no)` | 1 | 0..* |
| L-32 | `FK_team_member_2` | `team_member(customer_account_id)` | `account(account_id)` | 1 | 0..* |
| L-33 | `FK_tournament_matches_1` | `tournament_matches(tournament_id)` | `tournament(tournament_id)` | 1 | 0..* |
| L-34 | `FK_match_team_1` | `match_team(tournament_id, match_no)` | `tournament_matches(tournament_id, match_no)` | 1 | 0..* |
| L-34 | `FK_match_team_2` | `match_team(tournament_id, team_no)` | `team(tournament_id, team_no)` | 1 | 0..* |
| L-35 | `FK_match_result_revision_1` | `match_result_revision(tournament_id, match_no)` | `tournament_matches(tournament_id, match_no)` | 1 | 0..* |
| L-35 | `FK_match_result_revision_2` | `match_result_revision(tournament_id, winner_team_no)` | `team(tournament_id, team_no)` | 1 | 0..* |
| L-35 | `FK_match_result_revision_3` | `match_result_revision(recorded_by_account_id)` | `account(account_id)` | 1 | 0..* |
| L-36 | `FK_match_progression_1` | `match_progression(tournament_id, target_match_no)` | `tournament_matches(tournament_id, match_no)` | 1 | 0..* |
| L-36 | `FK_match_progression_2` | `match_progression(tournament_id, source_match_no)` | `tournament_matches(tournament_id, match_no)` | 0..1 | 0..* |
| L-36 | `FK_match_progression_3` | `match_progression(tournament_id, bye_team_no)` | `team(tournament_id, team_no)` | 0..1 | 0..* |

## 29 ràng buộc LDM

| LDM | Mục đích | Hiện thực vật lý trong thiết kế | Điều kiện kiểm thêm |
| --- | --- | --- | --- |
| K-01 | Khóa và FK | PK/FK trong PHYSICAL_SCHEMA, CK_court_allocation_match_pair | Bảo đảm đích tồn tại và đúng cặp optional. |
| K-02 | Miền | CHECK theo bảng, NOT NULL, kiểu và precision | Service kiểm miền theo từng ngữ cảnh và không tự chọn làm tròn. |
| K-03 | Duy nhất có điều kiện | UX_account_12, UX_account_13, CK_account_customer_phone | Account active role Customer phải có điện thoại. Walk-in có thể không liên kết Account. |
| K-04 | Điều kiện và quyền | FK_account_1, CK_account_role_branch, khóa Account | Role và ngữ cảnh Branch kiểm ở server. Chặn phiên hiện có khi khóa. |
| K-05 | Giao dịch và bảo mật | CK_account_verification_window, CK_account_verification_reset_owner, RT-12 | Đọc email đã xác minh và cập nhật có điều kiện trong giao dịch OTP. |
| K-06 | Điều kiện và FK | CK_court_allocation_one_owner, CK_court_allocation_match_pair, CK_court_allocation_hold | Một chủ thể và online hold chỉ cho Booking. |
| K-07 | Nhiều quan hệ | IX_court_allocation_26, khóa Branch/Court | Kiểm loại, chi nhánh, các trạng thái hiệu lực, khoảng và số lượng sân. |
| K-08 | Giao dịch | Khóa Court/Coach, RT-03/04 | Kiểm lịch đã lưu và các khoảng cùng yêu cầu. Ghi đủ hoặc rollback toàn bộ lượt, giữ lịch cũ nếu reschedule lỗi. |
| K-09 | Duy nhất và điều kiện | UQ_recurring_occurrence_05, UX_booking_14 | Giữ định danh gốc và trạng thái cũ, chặn sinh lại Booking cho cùng buổi. |
| K-10 | Miền và nhiều quan hệ | UQ_operating_hours_02, UQ_pricing_rule_03, khóa Branch, RT-13 | Kiểm khung, ngày hiệu lực giao nhau và mở cửa ở service. |
| K-11 | Duy nhất và lịch sử | UX_booking_price_block_15, UX_booking_price_block_16 | Kiểm history_id cùng Booking và giữ snapshot bất biến. |
| K-12 | Điều kiện | CK_booking_walk_in, FK Account riêng cho tác nhân và khách | Kiểm role Customer, không yêu cầu Account cho walk-in Booking hoặc Order độc lập. |
| K-13 | Khóa điều kiện | CK_orders_booking_kind, UX_orders_17 | Transaction tạo đúng một principal. Filter chỉ bảo đảm tối đa một. |
| K-14 | Điều kiện và nhiều quan hệ | CK_order_item_source, CK_order_item_returned | Kiểm cùng Booking/Branch và xác nhận phục vụ trước thu. |
| K-15 | Giao dịch | CK_coach_reservation_ordered_interval, IX_coach_reservation_28, khóa Coach | Kiểm khoảng trong Booking và chung Branch, dùng đúng đơn vị tính, giữ sân/HLV hoặc rollback. |
| K-16 | Duy nhất và giao dịch | UQ_payment_attempt_08, khóa Order, RT-06 | Idempotency nội bộ và chống tác động callback lặp. Namespace provider cần xác nhận. |
| K-17 | Khóa và nhiều quan hệ | PK_order_collection, UQ_order_collection_09, 2 FK của order_collection | Ghi thu sau xác minh Receipt, đúng tiền/đơn vị, đúng Order và chưa thu. Giữ bằng chứng đối soát. |
| K-18 | Giao dịch | CK_court_allocation_hold, CK_coach_reservation_hold, RT-05 | Hạn giữ chung theo BR-045. Sau khóa, kiểm toàn bộ lượt giữ rồi xác nhận sân, HLV, Booking và ghi thu cùng commit. Tách giao tiếp cổng. |
| K-19 | Điều kiện và giao dịch | FK hoàn hoãn, CK_financial_transaction_flow_origin, CK_financial_transaction_refund_completion | Xác minh Admin, tổng đã/đang hoàn và trần; không sửa thu gốc. |
| K-20 | Duy nhất và điều kiện | UX_point_transaction_18, UX_point_transaction_19, CK_point_transaction_kind_source | Đủ điều kiện nguồn, cùng Customer, và Order độc lập được xét. UC-R-001 giữ backlog. |
| K-21 | Giao dịch | UQ_voucher_10, UQ_voucher_42, khóa Account, RT-09 | Cùng Customer cho bút toán và voucher. Trừ điểm và cấp cùng commit. Phát lại theo ID trả voucher gốc, từ chối khi ưu đãi khác. |
| K-22 | Điều kiện và giao dịch | UX_voucher_usage_20, UX_voucher_usage_21, UX_voucher_usage_22, khóa Order/Voucher | Một lượt hiệu lực theo hai chiều; kiểm chủ, hạn, điều kiện Order, nguồn khôi phục. |
| K-23 | Khóa và giao dịch | PK_team_member, FK ghép tới Team, khóa Tournament | Một người mỗi giải. Cùng giao dịch kiểm đúng hai người khác nhau, role Customer và sức chứa. |
| K-24 | FK và nhiều quan hệ | FK Court Allocation tới Match, FK ghép của match_team, khóa Court/Tournament | Kiểm sân cùng Branch và giao khoảng sân, đội, người chơi. |
| K-25 | Duy nhất và giao dịch | UX_match_result_revision_23, khóa Tournament | Giữ revision cũ, kiểm đội thắng có trong trận, tiến vòng nguyên tử. |
| K-26 | Điều kiện và FK | CK_match_progression_source, UX_match_progression_24, FK ghép cùng Tournament | PK chặn trùng vị trí đích, kiểm đồ thị không chu trình trước ghi. |
| K-27 | Độc lập vòng đời | Bảng và trạng thái Booking/Allocation/Order/Financial Transaction riêng | Không suy từ trạng thái Booking ra khoản thu hoặc trạng thái cuối Order. |
| K-28 | Dấu vết và công thức | booking_price_block, order_item, financial_transaction, point_transaction | Giữ snapshot/nguồn, truy vấn báo cáo/số dư từ dữ liệu gốc. Không cập nhật giá cũ theo biểu giá mới. |
| K-29 | Quyền nghiệp vụ | FK Account tác nhân, Staff Branch và kiểm ở service dưới khóa | Khóa/FK không cấp quyền. Áp quyền vai trò theo thao tác. |

## Đối chiếu finding đã đóng của CDM và LDM

| Finding | Dấu vết trong PDM |
| --- | --- |
| CDM-R-001 | K-04 và CK_account_role_branch giữ đúng một Branch cho Staff và cột trống cho Admin/Customer. |
| CDM-R-002 | K-17 kiểm cùng Order giữa Payment Attempt và khoản thu. Khoản tiền lệch tham chiếu giữ Financial Transaction đối soát. |
| CDM-R-003 | K-20 đến K-22 kiểm Account Customer của Order khớp chủ điểm/voucher. |
| CDM-R-004 | K-24 và K-26 kiểm sân cùng Branch của giải và FK tiến vòng cùng Tournament. |
| LDM-R-001 | K-03 và CK_account_customer_phone buộc Customer được phép đăng nhập có điện thoại chuẩn hóa. Walk-in có thể không có Account. |
| LDM-R-002 | K-17 kiểm verified receipt, số tiền, đơn vị tiền và Order. PK và UQ chặn ghi khoản thu thứ hai. |

Đây là đối chiếu bảo toàn thiết kế, kết quả G4 của các mission trước giữ theo hồ sơ của từng mission.

## 20 kịch bản nghiệp vụ

Kết quả là đối chiếu mô hình theo từng kịch bản của LDM, không phải kết quả chạy ứng dụng hoặc SQL Server. Mã RT dẫn đến bộ kiểm thử runtime trong [Transactions and Locking](TRANSACTIONS_AND_LOCKING.md).

| # | Kịch bản | Bảng vật lý liên quan | Kết luận thiết kế và giới hạn | Ràng buộc | Runtime |
| --- | --- | --- | --- | --- | --- |
| 01 | Customer đặt nhiều sân | account, account_verification, court_type, court, court_allocation, booking, booking_history, booking_price_block, orders | Bao phủ mô hình. Kiểm cùng loại/chi nhánh/khoảng, số phân bổ hiệu lực bằng số sân yêu cầu, một Order chính. Không ghi lẻ. | K-06, K-07, K-08, K-11, K-13 | RT-03, RT-04 |
| 02 | Staff ghi walk-in không tài khoản | account, account_verification, branch, booking, booking_history, booking_price_block, orders | Bao phủ mô hình. Tên và điện thoại ở ngữ cảnh walk-in. Account của Staff là người thao tác. Quan hệ Customer của Booking và Order có thể trống. | K-03, K-04, K-12 | RT-02 |
| 03 | Tranh một sân còn lại | court, court_allocation, booking, booking_history, booking_price_block | Bao phủ mô hình. Dùng một lịch hiệu lực, kiểm và ghi trong cùng thao tác được bảo vệ. Chỉ một yêu cầu có thể giữ, yêu cầu thất bại không ghi lẻ. | K-07, K-08 | RT-03 |
| 04 | Giữ online hết hạn | court_allocation, booking, booking_history, booking_price_block, orders, voucher_usage | Bao phủ mô hình. Giữ lịch sử phân bổ và mốc hết hạn, loại giữ hết hiệu lực khỏi lịch chiếm sân. Trả voucher nếu áp dụng, không xóa chứng cứ. | K-06, K-18, K-22 | RT-05 |
| 05 | Tiền đến sau hết giữ | court_allocation, booking, booking_history, booking_price_block, orders, payment_attempt, financial_transaction, order_collection | Giữ chứng cứ và không tự xác nhận lại Booking. OQ-012 còn mở về xử lý tiền đến muộn. | K-17, K-18, K-22 | RT-05, RT-06 |
| 06 | Khoản thu khác sau khi Order đã thu | orders, payment_attempt, financial_transaction, order_collection | Ràng buộc cùng Order và khóa order_collection ngăn ghi lần hai. Xử lý khoản dư vẫn mở. | K-16, K-17 | RT-06 |
| 07 | Chuỗi sinh nhiều buổi | booking, booking_history, booking_price_block, recurring_series, recurring_slot, recurring_occurrence, orders | Bao phủ mô hình. Mẫu nhiều thứ/khung còn tồn tại. Mỗi buổi gốc đã sinh có Booking và Order riêng, giá theo ngày giờ thực. | K-08, K-09, K-11, K-13 | RT-04, RT-10 |
| 08 | Buổi lặp đã hủy không sinh lại | booking, booking_history, booking_price_block, recurring_slot, recurring_occurrence | Bao phủ mô hình. Giữ buổi gốc và lịch sử hủy, kiểm định danh gốc khi xử lý lại. Đổi ngày giờ không thay định danh. | K-09, K-11 | RT-10 |
| 09 | Booking đã thu thêm dịch vụ | booking, booking_history, booking_price_block, orders, order_item, branch_service_offering, financial_transaction, order_collection | Bao phủ mô hình. Giữ Order sân 300.000 VND, đơn giá và khoản thu gốc. Tạo Order khác 90.000 VND cho vợt 60.000 và nước 30.000. | K-11, K-13, K-14, K-28 | RT-06, RT-13 |
| 10 | Order dịch vụ độc lập đủ điều kiện điểm | account, account_verification, orders, order_item, financial_transaction, order_collection, point_transaction | Bao phủ mô hình. Order không có Booking vẫn có thể đủ điều kiện khi Customer có tài khoản, đã thu và hoàn tất phục vụ. Chỉ cộng một lần sau khi kiểm nguồn và cùng Customer. UC-R-001 vẫn mở. | K-17, K-20 | RT-09 |
| 11 | Booking có thuê HLV | court_allocation, booking, booking_history, booking_price_block, order_item, coach, coach_availability, coach_reservation | Bao phủ mô hình. HLV đúng chi nhánh, khoảng thuê nằm trong buổi, phí có lịch sử. Đặt chung kiểm giữ đủ sân và HLV hoặc rollback. | K-07, K-08, K-14, K-15 | RT-04 |
| 12 | Booking đã thu hủy hoặc đổi | court_allocation, booking, booking_history, booking_price_block, orders, financial_transaction, order_collection | Giữ lịch sử và suất cũ cho tới khi giữ được suất mới. Nhánh đổi khác giá trong cửa sổ không hoàn còn mở. | K-08, K-11, K-19, K-27 | RT-04, RT-07 |
| 13 | Hoàn tiền ảnh hưởng điểm | account, account_verification, orders, financial_transaction, order_collection, point_transaction | Hoàn phải có nguồn và điều chỉnh một lần. Điểm đã tiêu hoặc số dư thiếu còn mở. | K-17, K-19, K-20 | RT-07, RT-09 |
| 14 | Giải phóng hoặc khôi phục voucher | orders, financial_transaction, order_collection, point_transaction, voucher, voucher_usage | Giữ/dùng/trả/khôi phục có lịch sử. Voucher tại sân và hoàn một phần còn mở. | K-18, K-19, K-22 | RT-08 |
| 15 | Giải hoặc bảo trì trùng lịch Booking | court, maintenance, court_allocation, booking, booking_history, booking_price_block, tournament_matches, match_team | Bao phủ mô hình. Dùng cùng lịch sân hiệu lực và kiểm xung đột toàn khoảng. Sân của trận cùng Branch với Tournament. Mỗi Allocation một mục đích, không ghi đè phân bổ hiệu lực. | K-06, K-07, K-08, K-24 | RT-03, RT-11 |
| 16 | Người chơi tham gia hai đội trong cùng giải | tournament, team, team_member, match_team | PK (tournament_id, customer_account_id) cùng FK đội theo giải chặn tham gia hai đội. Phê duyệt G1 đã chốt định danh bằng Account. | K-23 | RT-11 |
| 17 | Đội thắng tiến vòng | team, tournament_matches, match_team, match_result_revision, match_progression | Bao phủ mô hình. Ghi kết quả và đường đi một lần cho cùng trận. Trận nguồn và đích cùng Tournament. BYE đưa đội vào trận đích, không tạo trận hoặc chiếm sân chỉ cho BYE; không ghi đè trận đã đấu. | K-24, K-25, K-26 | RT-11 |
| 18 | Staff thao tác ngoài chi nhánh | account, account_verification, branch, booking, booking_history, booking_price_block, orders, tournament | Bao phủ mô hình. Kiểm Branch được giao với chi nhánh đối tượng trước khi thay đổi. Admin thao tác với ngữ cảnh chi nhánh và quyền toàn hệ thống. | K-04, K-29 | RT-02, RT-12 |
| 19 | Đổi biểu giá sau khi đặt xác nhận | pricing_rule, booking, booking_history, booking_price_block, orders, order_item | Bao phủ mô hình. Áp giá hiệu lực mới cho yêu cầu mới. Giá nghiệp vụ đã xác nhận và số tiền/đơn giá lịch sử vẫn giữ nguyên. | K-10, K-11, K-28 | RT-13 |
| 20 | Order sau hủy hoặc no-show | court_allocation, booking, booking_history, booking_price_block, orders, financial_transaction, order_collection | Giữ trạng thái từng đối tượng và bằng chứng. Trạng thái cuối Order vẫn chờ FIND-REQ-014. | K-17, K-18, K-27 | RT-05, RT-07 |
