# Quan hệ logic

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Từ điển](DATA_DICTIONARY.md) · [Ràng buộc](CONSTRAINTS.md)

Mỗi FK nối một dòng nguồn với tối đa một dòng đích. FK bắt buộc nối đúng một đích. FK tùy chọn có thể không có đích khi thuộc tính tùy chọn tương ứng trống. Với cặp Match trong Allocation, cả hai cùng có hoặc cùng trống. Với FK nguồn tiến vòng, tournament_id luôn có theo PK; số trận/đội tùy chọn quyết định nhánh nào tham gia.

| Nguồn | FK | Đích | Đích trên một nguồn | Nguồn trên một đích |
| --- | --- | --- | --- | --- |
| account | staff_branch_id | branch(branch_id) | 0..1 | 0..* |
| account_verification | account_id | account(account_id) | 0..1 | 0..* |
| court | branch_id | branch(branch_id) | 1 | 0..* |
| court | court_type_id | court_type(court_type_id) | 1 | 0..* |
| operating_hours | branch_id | branch(branch_id) | 1 | 0..* |
| pricing_rule | branch_id | branch(branch_id) | 1 | 0..* |
| pricing_rule | court_type_id | court_type(court_type_id) | 1 | 0..* |
| maintenance | created_by_account_id | account(account_id) | 0..1 | 0..* |
| court_allocation | court_id | court(court_id) | 1 | 0..* |
| court_allocation | booking_id | booking(booking_id) | 0..1 | 0..* |
| court_allocation | maintenance_id | maintenance(maintenance_id) | 0..1 | 0..* |
| court_allocation | match_tournament_id, match_no | match(tournament_id, match_no) | 0..1 | 0..* |
| booking | branch_id | branch(branch_id) | 1 | 0..* |
| booking | court_type_id | court_type(court_type_id) | 1 | 0..* |
| booking | occurrence_id | recurring_occurrence(occurrence_id) | 0..1 | 0..1 |
| booking | customer_account_id | account(account_id) | 0..1 | 0..* |
| booking | created_by_account_id | account(account_id) | 0..1 | 0..* |
| booking_history | booking_id | booking(booking_id) | 1 | 0..* |
| booking_history | actor_account_id | account(account_id) | 0..1 | 0..* |
| booking_price_block | booking_id | booking(booking_id) | 1 | 0..* |
| booking_price_block | pricing_rule_id | pricing_rule(pricing_rule_id) | 0..1 | 0..* |
| booking_price_block | history_id | booking_history(booking_history_id) | 0..1 | 0..* |
| recurring_series | branch_id | branch(branch_id) | 1 | 0..* |
| recurring_series | court_type_id | court_type(court_type_id) | 1 | 0..* |
| recurring_series | requested_by_account_id | account(account_id) | 0..1 | 0..* |
| recurring_slot | series_id | recurring_series(series_id) | 1 | 0..* |
| recurring_occurrence | slot_id | recurring_slot(slot_id) | 1 | 0..* |
| order | branch_id | branch(branch_id) | 1 | 0..* |
| order | booking_id | booking(booking_id) | 0..1 | 0..* |
| order | customer_account_id | account(account_id) | 0..1 | 0..* |
| order | created_by_account_id | account(account_id) | 0..1 | 0..* |
| order_item | order_id | order(order_id) | 1 | 0..* |
| order_item | branch_service_offering_id | branch_service_offering(branch_service_offering_id) | 0..1 | 0..* |
| order_item | coach_reservation_id | coach_reservation(coach_reservation_id) | 0..1 | 0..* |
| order_item | confirmed_by_account_id | account(account_id) | 0..1 | 0..* |
| branch_service_offering | branch_id | branch(branch_id) | 1 | 0..* |
| branch_service_offering | service_id | service(service_id) | 1 | 0..* |
| coach | branch_id | branch(branch_id) | 1 | 0..* |
| coach_availability | coach_id | coach(coach_id) | 1 | 0..* |
| coach_reservation | coach_id | coach(coach_id) | 1 | 0..* |
| coach_reservation | booking_id | booking(booking_id) | 1 | 0..* |
| payment_attempt | order_id | order(order_id) | 1 | 0..* |
| financial_transaction | payment_attempt_id | payment_attempt(payment_attempt_id) | 0..1 | 0..* |
| financial_transaction | context_order_id | order(order_id) | 0..1 | 0..* |
| financial_transaction | original_collection_id | order_collection(financial_transaction_id) | 0..1 | 0..* |
| financial_transaction | approved_by_account_id | account(account_id) | 0..1 | 0..* |
| order_collection | order_id | order(order_id) | 1 | 0..1 |
| order_collection | financial_transaction_id | financial_transaction(financial_transaction_id) | 1 | 0..1 |
| point_transaction | customer_account_id | account(account_id) | 1 | 0..* |
| point_transaction | source_order_id | order(order_id) | 0..1 | 0..* |
| point_transaction | source_refund_id | financial_transaction(financial_transaction_id) | 0..1 | 0..* |
| voucher | customer_account_id | account(account_id) | 1 | 0..* |
| voucher | voucher_offer_id | voucher_offer(voucher_offer_id) | 1 | 0..* |
| voucher | redemption_point_transaction_id | point_transaction(point_transaction_id) | 1 | 0..1 |
| voucher_usage | voucher_id | voucher(voucher_id) | 1 | 0..* |
| voucher_usage | order_id | order(order_id) | 1 | 0..* |
| voucher_usage | restored_from_refund_id | financial_transaction(financial_transaction_id) | 0..1 | 0..* |
| tournament | branch_id | branch(branch_id) | 1 | 0..* |
| tournament | created_by_account_id | account(account_id) | 1 | 0..* |
| team | tournament_id | tournament(tournament_id) | 1 | 0..* |
| team | submitted_by_account_id | account(account_id) | 1 | 0..* |
| team_member | tournament_id, team_no | team(tournament_id, team_no) | 1 | 0..* |
| team_member | customer_account_id | account(account_id) | 1 | 0..* |
| match | tournament_id | tournament(tournament_id) | 1 | 0..* |
| match_team | tournament_id, match_no | match(tournament_id, match_no) | 1 | 0..* |
| match_team | tournament_id, team_no | team(tournament_id, team_no) | 1 | 0..* |
| match_result_revision | tournament_id, match_no | match(tournament_id, match_no) | 1 | 0..* |
| match_result_revision | tournament_id, winner_team_no | team(tournament_id, team_no) | 1 | 0..* |
| match_result_revision | recorded_by_account_id | account(account_id) | 1 | 0..* |
| match_progression | tournament_id, target_match_no | match(tournament_id, match_no) | 1 | 0..* |
| match_progression | tournament_id, source_match_no | match(tournament_id, match_no) | 0..1 | 0..* |
| match_progression | tournament_id, bye_team_no | team(tournament_id, team_no) | 0..1 | 0..* |

## Quan hệ có lực lượng theo điều kiện

| Quan hệ | Điều kiện bổ sung |
| --- | --- |
| Branch–Account | Staff đúng một nhánh; Admin/Customer không tham gia phân công. |
| Booking–Order | Đúng một principal tại commit và 0..* additional. Standalone không có Booking. |
| Court Allocation–mục đích | Một Allocation có đúng một đích trong ba vai trò. Booking đủ số phân bổ hiệu lực khi giữ/xác nhận. |
| Slot–Occurrence–Booking | Chuỗi có ít nhất một slot hợp lệ. Giữ 0..* buổi gốc cho slot; mỗi buổi gốc có tối đa một Booking. |
| Order–lần thu–ghi nhận | Nhiều lần thử. Tối đa một ghi nhận thu cho Order và một Order cho mỗi khoản ghi nhận. Khác biệt giữa liên kết ngữ cảnh và nhận thu giữ chứng cứ đối soát. |
| Voucher–Order | Nhiều lượt lịch sử. Tối đa một lượt giữ/dùng hiệu lực ở mỗi phía; kiểm cùng Customer. |
| Team–thành viên–Match | Đội hợp lệ có đúng hai thành viên. Trận chưa sẵn sàng có thể chưa đủ đội; trận thi đấu có hai đội khác nhau. Mỗi trận một revision hiện hành và tối đa hai suất nhận; trận nguồn tối đa một nhánh ra. |

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
