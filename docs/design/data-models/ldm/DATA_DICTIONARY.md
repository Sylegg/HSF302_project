# Từ điển dữ liệu logic

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Quan hệ](RELATIONSHIPS.md) · [Ràng buộc](CONSTRAINTS.md) · [Nguồn CDM](TRACEABILITY.md)

| Miền | Ý nghĩa |
| --- | --- |
| id | định danh logic |
| text | văn bản |
| contact | liên hệ chuẩn hóa theo chính sách áp dụng |
| proof | dữ liệu xác minh được bảo vệ, không bản rõ |
| instant | mốc thời gian |
| date | ngày nghiệp vụ |
| time | giờ trong ngày |
| weekday | thứ |
| day_group | ngày thường hoặc cuối tuần theo quy tắc |
| count | số nguyên đếm, không âm; khác 0 khi dùng làm số thứ tự hoặc lượng yêu cầu |
| signed_count | số nguyên có dấu |
| quantity | lượng theo đơn vị của khoản |
| money | giá trị tiền logic không âm, làm tròn theo chính sách chưa chốt |
| currency | mã đơn vị tiền |
| status | trạng thái nghiệp vụ theo 12_BUSINESS_LIFECYCLES và quy tắc loại đối tượng |
| kind | loại nghiệp vụ theo thuộc tính |
| code | mã trong phạm vi nghiệp vụ |
| reference | tham chiếu đối chiếu hoặc bằng chứng |
| flag | có/không |
| role | admin, staff hoặc customer |
| order_kind | principal, additional hoặc standalone |
| item_kind | court_fee, coach_fee, rental hoặc sale |
| flow_kind | receipt hoặc refund |
| point_kind | award, redemption hoặc refund_adjustment |
| slot | vị trí nhận 1 hoặc 2 |

Cột khóa ghi vị trí tham gia PK/FK. Tên miền logic giữ độc lập với kiểu SQL Server. Giá trị dẫn xuất không lưu gồm số dư điểm, thực thu báo cáo và lịch khả dụng. `amount_due` là số phải thu lưu khi chốt nghiệp vụ, phải giữ nguyên sau khi ghi thu hợp lệ.

## L-01 · `account`

- **Mục đích và lịch sử** Giữ vai trò và nhánh hiện tại, dấu xác minh và trạng thái khóa.
- **Nguồn** ACC · FR-AUTH-001, BR-001, BR-024, BR-036 · K-01, K-03, K-04, K-05.
- **Quan hệ CDM liên quan** R-01, R-09, R-10, R-20, R-24, R-25, R-39, R-43, R-49, R-51. **Quyết định nguồn** DEC-013 và phê duyệt bổ sung Mission 06 tại G1.
- **PK** `(account_id)`.
- **FK** staff_branch_id → branch(branch_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE phone_normalized nếu có; UNIQUE email_normalized nếu có.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| account_id | id | Có | PK | Lưu |
| role | role | Có | — | Lưu |
| staff_branch_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| phone_normalized | contact | Bắt buộc cho Customer được phép đăng nhập bằng số điện thoại; tùy chọn khi không áp dụng | — | Lưu |
| email_normalized | contact | Tùy chọn hoặc theo điều kiện | — | Lưu |
| password_hash | proof | Có | — | Lưu |
| account_status | status | Có | — | Lưu |
| email_verified_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-02 · `account_verification`

- **Mục đích và lịch sử** Account có thể chưa được cấp khi đăng ký. Khôi phục phải gắn Account và email đã xác minh. Verifier không phải OTP bản rõ.
- **Nguồn** ACC · FR-AUTH-001, BR-001, BR-024, BR-036 · K-01, K-03, K-05.
- **Quan hệ CDM liên quan** R-01, R-09, R-10, R-20, R-24, R-25, R-39, R-43, R-49, R-51. **Quyết định nguồn** DEC-013 và phê duyệt bổ sung Mission 06 tại G1.
- **PK** `(verification_id)`.
- **FK** account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| verification_id | id | Có | PK | Lưu |
| account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| target_email_normalized | contact | Có | — | Lưu |
| purpose | kind | Có | — | Lưu |
| otp_verifier | proof | Có | — | Lưu |
| issued_at | instant | Có | — | Lưu |
| expires_at | instant | Có | — | Lưu |
| consumed_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| failed_attempts | count | Có | — | Lưu |
| resend_count | count | Có | — | Lưu |
| last_sent_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-03 · `branch`

- **Mục đích và lịch sử** Chi nhánh của sân, Staff, Order và giải.
- **Nguồn** BRN · FR-BRANCH-001, BR-001, BR-002, BR-037 · K-01, K-04.
- **Quan hệ CDM liên quan** R-01, R-02, R-04, R-05, R-07, R-18, R-23, R-27, R-30, R-48. **Quyết định nguồn** DEC-013, DEC-014.
- **PK** `(branch_id)`.
- **FK** —.
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| branch_id | id | Có | PK | Lưu |
| name | text | Có | — | Lưu |
| operating_status | status | Có | — | Lưu |

## L-04 · `court_type`

- **Mục đích và lịch sử** Loại sân khách chọn.
- **Nguồn** CTY · FR-COURT-001, FR-BOOK-002, BR-004, BR-005, BR-019 · K-01.
- **Quan hệ CDM liên quan** R-03, R-06, R-08, R-19. **Quyết định nguồn** DEC-014, DEC-015.
- **PK** `(court_type_id)`.
- **FK** —.
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| court_type_id | id | Có | PK | Lưu |
| name | text | Có | — | Lưu |
| description | text | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-05 · `court`

- **Mục đích và lịch sử** Giữ mã nghiệp vụ ổn định phục vụ thứ tự phân sân.
- **Nguồn** CRT · FR-COURT-001, FR-BOOK-001, BR-003, BR-005, BR-017 · K-01, K-07.
- **Quan hệ CDM liên quan** R-02, R-03, R-11. **Quyết định nguồn** DEC-015.
- **PK** `(court_id)`.
- **FK** branch_id → branch(branch_id); court_type_id → court_type(court_type_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (branch_id, court_code) cho mã sân trong chi nhánh.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| court_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| court_type_id | id | Có | FK | Lưu |
| court_code | code | Có | — | Lưu |
| court_status | status | Có | — | Lưu |

## L-06 · `operating_hours`

- **Mục đích và lịch sử** Giờ hoạt động theo ngày; đổi giờ kiểm Booking hiện hữu.
- **Nguồn** HRS · FR-BRANCH-001, FR-BOOK-002, BR-002, BR-016, BR-037 · K-01, K-07.
- **Quan hệ CDM liên quan** R-04. **Quyết định nguồn** DEC-014.
- **PK** `(operating_hours_id)`.
- **FK** branch_id → branch(branch_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (branch_id, weekday, opens_at, closes_at).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| operating_hours_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| weekday | weekday | Có | — | Lưu |
| opens_at | time | Có | — | Lưu |
| closes_at | time | Có | — | Lưu |

## L-07 · `pricing_rule`

- **Mục đích và lịch sử** Chống giao nhau cả khung giá và hiệu lực áp cùng phạm vi.
- **Nguồn** PRC · FR-PRICE-001, FR-BOOK-001, BR-004, BR-016, BR-037 · K-01, K-10.
- **Quan hệ CDM liên quan** R-05, R-06. **Quyết định nguồn** DEC-014.
- **PK** `(pricing_rule_id)`.
- **FK** branch_id → branch(branch_id); court_type_id → court_type(court_type_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (branch_id, court_type_id, day_group, starts_at, ends_at, effective_from).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| pricing_rule_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| court_type_id | id | Có | FK | Lưu |
| day_group | day_group | Có | — | Lưu |
| starts_at | time | Có | — | Lưu |
| ends_at | time | Có | — | Lưu |
| effective_from | date | Có | — | Lưu |
| effective_until | date | Tùy chọn hoặc theo điều kiện | — | Lưu |
| block_price | money | Có | — | Lưu |

## L-08 · `maintenance`

- **Mục đích và lịch sử** Mục đích bảo trì; thời gian/sân chặn lấy qua Allocation.
- **Nguồn** MNT · FR-COURT-001, BR-003, BR-017 · K-01, K-10.
- **Quan hệ CDM liên quan** R-14. **Quyết định nguồn** DEC-015.
- **PK** `(maintenance_id)`.
- **FK** created_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| maintenance_id | id | Có | PK | Lưu |
| reason | text | Có | — | Lưu |
| maintenance_status | status | Có | — | Lưu |
| created_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |

## L-09 · `court_allocation`

- **Mục đích và lịch sử** Lưu từng phân bổ và tình trạng hiệu lực. Các trường Match cùng có hoặc cùng trống; đúng một mục đích.
- **Nguồn** ALL · FR-COURT-001, FR-BOOK-001, FR-EVENT-001, BR-003, BR-005, BR-017, BR-019, BR-038, BR-045 · K-01, K-02, K-06, K-07, K-08, K-18, K-24.
- **Quan hệ CDM liên quan** R-11, R-12, R-13, R-14. **Quyết định nguồn** DEC-015, DEC-024.
- **PK** `(allocation_id)`.
- **FK** court_id → court(court_id); booking_id → booking(booking_id); maintenance_id → maintenance(maintenance_id); match_tournament_id, match_no → match(tournament_id, match_no).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| allocation_id | id | Có | PK | Lưu |
| court_id | id | Có | FK | Lưu |
| booking_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| maintenance_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| match_tournament_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| match_no | count | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| starts_at | instant | Có | — | Lưu |
| ends_at | instant | Có | — | Lưu |
| allocation_status | status | Có | — | Lưu |
| hold_expires_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| released_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-10 · `booking`

- **Mục đích và lịch sử** Giá xác nhận và trạng thái hiện hành; ngữ cảnh walk-in độc lập Account thao tác.
- **Nguồn** BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-07, K-08, K-09, K-10, K-12, K-13.
- **Quan hệ CDM liên quan** R-07, R-08, R-09, R-10, R-12, R-17, R-21, R-22, R-32. **Quyết định nguồn** DEC-013, DEC-015, DEC-016, DEC-024.
- **PK** `(booking_id)`.
- **FK** branch_id → branch(branch_id); court_type_id → court_type(court_type_id); occurrence_id → recurring_occurrence(occurrence_id); customer_account_id → account(account_id); created_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE occurrence_id nếu có.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| booking_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| court_type_id | id | Có | FK | Lưu |
| occurrence_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| customer_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| created_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| walk_in_name | text | Tùy chọn hoặc theo điều kiện | — | Lưu |
| walk_in_phone | contact | Tùy chọn hoặc theo điều kiện | — | Lưu |
| source_kind | kind | Có | — | Lưu |
| requested_court_count | count | Có | — | Lưu |
| starts_at | instant | Có | — | Lưu |
| ends_at | instant | Có | — | Lưu |
| booking_status | status | Có | — | Lưu |
| collection_mode | kind | Có | — | Lưu |
| confirmed_total | money | Tùy chọn hoặc theo điều kiện | — | Lưu snapshot |
| confirmed_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| checked_in_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| checked_out_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-11 · `booking_history`

- **Mục đích và lịch sử** Dấu vết hủy/đổi và giá tại thời điểm thay đổi. Không ghi đè lịch sử phân bổ.
- **Nguồn** BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-08, K-27, K-28.
- **Quan hệ CDM liên quan** R-07, R-08, R-09, R-10, R-12, R-17, R-21, R-22, R-32. **Quyết định nguồn** DEC-013, DEC-015, DEC-016, DEC-024.
- **PK** `(booking_history_id)`.
- **FK** booking_id → booking(booking_id); actor_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| booking_history_id | id | Có | PK | Lưu |
| booking_id | id | Có | FK | Lưu |
| actor_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| event_kind | kind | Có | — | Lưu |
| happened_at | instant | Có | — | Lưu |
| status_before | status | Tùy chọn hoặc theo điều kiện | — | Lưu |
| status_after | status | Tùy chọn hoặc theo điều kiện | — | Lưu |
| starts_before | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| ends_before | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| starts_after | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| ends_after | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| price_before | money | Tùy chọn hoặc theo điều kiện | — | Lưu snapshot |
| price_after | money | Tùy chọn hoặc theo điều kiện | — | Lưu snapshot |
| reason | text | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-12 · `booking_price_block`

- **Mục đích và lịch sử** Snapshot chi tiết theo block. history_id nếu có phải thuộc cùng Booking; bản đầu có thể trống history_id.
- **Nguồn** BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-10, K-11, K-28.
- **Quan hệ CDM liên quan** R-07, R-08, R-09, R-10, R-12, R-17, R-21, R-22, R-32. **Quyết định nguồn** DEC-013, DEC-015, DEC-016, DEC-024.
- **PK** `(booking_price_block_id)`.
- **FK** booking_id → booking(booking_id); pricing_rule_id → pricing_rule(pricing_rule_id); history_id → booking_history(booking_history_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (booking_id, block_starts_at) khi history_id trống; UNIQUE (history_id, block_starts_at) khi có history_id.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| booking_price_block_id | id | Có | PK | Lưu |
| booking_id | id | Có | FK | Lưu |
| pricing_rule_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| history_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| block_starts_at | instant | Có | — | Lưu |
| court_quantity | count | Có | — | Lưu |
| block_unit_price | money | Có | — | Lưu snapshot |
| block_amount | money | Có | — | Lưu snapshot |

## L-13 · `recurring_series`

- **Mục đích và lịch sử** Mẫu lặp vẫn còn dù chưa sinh Booking.
- **Nguồn** SER · FR-REC-001, BR-006, BR-033, BR-034 · K-01, K-09.
- **Quan hệ CDM liên quan** R-15, R-18, R-19, R-20. **Quyết định nguồn** DEC-017.
- **PK** `(series_id)`.
- **FK** branch_id → branch(branch_id); court_type_id → court_type(court_type_id); requested_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| series_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| court_type_id | id | Có | FK | Lưu |
| requested_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| period_start | date | Có | — | Lưu |
| period_end | date | Có | — | Lưu |
| court_quantity | count | Có | — | Lưu |
| series_status | status | Có | — | Lưu |

## L-14 · `recurring_slot`

- **Mục đích và lịch sử** Có nhiều thứ và nhiều khung cùng thứ; không sửa mất ý nghĩa slot đã có buổi.
- **Nguồn** SLT · FR-REC-001, BR-006, BR-033 · K-01, K-09.
- **Quan hệ CDM liên quan** R-15, R-16. **Quyết định nguồn** DEC-017.
- **PK** `(slot_id)`.
- **FK** series_id → recurring_series(series_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (series_id, weekday, starts_at, ends_at).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| slot_id | id | Có | PK | Lưu |
| series_id | id | Có | FK | Lưu |
| weekday | weekday | Có | — | Lưu |
| starts_at | time | Có | — | Lưu |
| ends_at | time | Có | — | Lưu |

## L-15 · `recurring_occurrence`

- **Mục đích và lịch sử** slot_id xác định chuỗi. Giữ danh tính gốc khi đổi/hủy.
- **Nguồn** OCC · FR-REC-001, FR-BOOK-001, BR-006, BR-018, BR-033, BR-034 · K-01, K-09.
- **Quan hệ CDM liên quan** R-16, R-17. **Quyết định nguồn** DEC-016, DEC-017.
- **PK** `(occurrence_id)`.
- **FK** slot_id → recurring_slot(slot_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (slot_id, original_play_date, original_starts_at, original_ends_at).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| occurrence_id | id | Có | PK | Lưu |
| slot_id | id | Có | FK | Lưu |
| original_play_date | date | Có | — | Lưu |
| original_starts_at | time | Có | — | Lưu |
| original_ends_at | time | Có | — | Lưu |
| occurrence_status | status | Có | — | Lưu |

## L-16 · `order`

- **Mục đích và lịch sử** Giữ số tiền đã thu theo lịch sử; khoản thu hợp lệ truy qua order_collection.
- **Nguồn** ORD · FR-ORDER-001, FR-PAY-001, FR-LOYALTY-001, BR-007, BR-010, BR-012, BR-025, BR-040 · K-01, K-12, K-13, K-27, K-28.
- **Quan hệ CDM liên quan** R-21, R-22, R-23, R-24, R-25, R-26, R-34, R-36, R-37, R-40, R-46. **Quyết định nguồn** DEC-019, DEC-022, DEC-024.
- **PK** `(order_id)`.
- **FK** branch_id → branch(branch_id); booking_id → booking(booking_id); customer_account_id → account(account_id); created_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE booking_id trong phạm vi order_kind=principal.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| order_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| booking_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| customer_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| created_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| service_guest_name | text | Tùy chọn hoặc theo điều kiện | — | Lưu |
| service_guest_phone | contact | Tùy chọn hoặc theo điều kiện | — | Lưu |
| order_kind | order_kind | Có | — | Lưu |
| order_status | status | Có | — | Lưu |
| amount_due | money | Có | — | Lưu |
| currency | currency | Có | — | Lưu |
| service_completed_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| created_at | instant | Có | — | Lưu |

## L-17 · `order_item`

- **Mục đích và lịch sử** Khoản sân dùng Booking của Order; phí HLV dùng FK HLV; vợt/nước dùng FK chào dịch vụ. Giữ giá/mức lượng lịch sử.
- **Nguồn** ITM · FR-ORDER-001, FR-SERVICE-001, FR-COACH-001, BR-007, BR-009, BR-040, BR-041 · K-01, K-14, K-28.
- **Quan hệ CDM liên quan** R-26, R-29, R-33. **Quyết định nguồn** DEC-019, DEC-020, DEC-021.
- **PK** `(order_item_id)`.
- **FK** order_id → order(order_id); branch_service_offering_id → branch_service_offering(branch_service_offering_id); coach_reservation_id → coach_reservation(coach_reservation_id); confirmed_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| order_item_id | id | Có | PK | Lưu |
| order_id | id | Có | FK | Lưu |
| item_kind | item_kind | Có | — | Lưu |
| branch_service_offering_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| coach_reservation_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| quantity | quantity | Có | — | Lưu |
| unit_price | money | Có | — | Lưu |
| line_amount | money | Có | — | Lưu snapshot |
| availability_confirmed_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| confirmed_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| fulfillment_status | status | Có | — | Lưu |
| served_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| returned_quantity | quantity | Tùy chọn hoặc theo điều kiện | — | Lưu |
| returned_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-18 · `service`

- **Mục đích và lịch sử** Danh mục thuê/bán, không giữ số lượng kho.
- **Nguồn** SVC · FR-SERVICE-001, BR-008, BR-041 · K-01, K-14.
- **Quan hệ CDM liên quan** R-28. **Quyết định nguồn** DEC-020.
- **PK** `(service_id)`.
- **FK** —.
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| service_id | id | Có | PK | Lưu |
| name | text | Có | — | Lưu |
| service_kind | kind | Có | — | Lưu |
| unit_label | text | Có | — | Lưu |

## L-19 · `branch_service_offering`

- **Mục đích và lịch sử** Khả dụng cấu hình tại chi nhánh khác với Staff xác nhận trước thu từng khoản.
- **Nguồn** OFR · FR-SERVICE-001, FR-ORDER-001, BR-008, BR-040, BR-041 · K-01, K-14.
- **Quan hệ CDM liên quan** R-27, R-28, R-29. **Quyết định nguồn** DEC-019, DEC-020.
- **PK** `(branch_service_offering_id)`.
- **FK** branch_id → branch(branch_id); service_id → service(service_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (branch_id, service_id) cho chào hiện hành.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| branch_service_offering_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| service_id | id | Có | FK | Lưu |
| unit_price | money | Có | — | Lưu |
| availability_status | status | Có | — | Lưu |

## L-20 · `coach`

- **Mục đích và lịch sử** HLV một chi nhánh và không có vai trò đăng nhập.
- **Nguồn** COA · FR-COACH-001, BR-009, BR-028, BR-042 · K-01, K-15.
- **Quan hệ CDM liên quan** R-30, R-31. **Quyết định nguồn** DEC-021.
- **PK** `(coach_id)`.
- **FK** branch_id → branch(branch_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| coach_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| name | text | Có | — | Lưu |
| coach_status | status | Có | — | Lưu |
| current_hourly_price | money | Có | — | Lưu |

## L-21 · `coach_availability`

- **Mục đích và lịch sử** Nhiều ngày và khung giờ; khả dụng thực phải xét lịch thuê hiệu lực.
- **Nguồn** COA · FR-COACH-001, BR-009, BR-028, BR-042 · K-01, K-15.
- **Quan hệ CDM liên quan** R-30, R-31. **Quyết định nguồn** DEC-021.
- **PK** `(coach_availability_id)`.
- **FK** coach_id → coach(coach_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (coach_id, weekday, starts_at, ends_at).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| coach_availability_id | id | Có | PK | Lưu |
| coach_id | id | Có | FK | Lưu |
| weekday | weekday | Có | — | Lưu |
| starts_at | time | Có | — | Lưu |
| ends_at | time | Có | — | Lưu |

## L-22 · `coach_reservation`

- **Mục đích và lịch sử** Sân và HLV đặt chung phải được giữ đủ trước khi xác nhận.
- **Nguồn** CRS · FR-COACH-001, FR-BOOK-001, FR-ORDER-001, BR-007, BR-009, BR-028, BR-042 · K-01, K-15.
- **Quan hệ CDM liên quan** R-31, R-32, R-33. **Quyết định nguồn** DEC-019, DEC-021.
- **PK** `(coach_reservation_id)`.
- **FK** coach_id → coach(coach_id); booking_id → booking(booking_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| coach_reservation_id | id | Có | PK | Lưu |
| coach_id | id | Có | FK | Lưu |
| booking_id | id | Có | FK | Lưu |
| starts_at | instant | Có | — | Lưu |
| ends_at | instant | Có | — | Lưu |
| reservation_status | status | Có | — | Lưu |
| hold_expires_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| hourly_price_snapshot | money | Tùy chọn hoặc theo điều kiện | — | Lưu snapshot |
| confirmed_fee | money | Tùy chọn hoặc theo điều kiện | — | Lưu snapshot |

## L-23 · `payment_attempt`

- **Mục đích và lịch sử** Lưu lần lỗi hay chờ; không tạo lần mới khi kết quả trước còn chưa rõ.
- **Nguồn** PAT · FR-PAY-001, BR-012, BR-031, BR-045 · K-01, K-16, K-18.
- **Quan hệ CDM liên quan** R-34, R-35. **Quyết định nguồn** DEC-024.
- **PK** `(payment_attempt_id)`.
- **FK** order_id → order(order_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (order_id, request_reference); tham chiếu nhà cung cấp chỉ duy nhất trong phạm vi phát hành đã xác minh.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| payment_attempt_id | id | Có | PK | Lưu |
| order_id | id | Có | FK | Lưu |
| channel | kind | Có | — | Lưu |
| requested_amount | money | Có | — | Lưu |
| request_reference | reference | Có | — | Lưu |
| provider_attempt_reference | reference | Tùy chọn hoặc theo điều kiện | — | Lưu |
| attempt_status | status | Có | — | Lưu |
| requested_at | instant | Có | — | Lưu |
| resolved_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-24 · `financial_transaction`

- **Mục đích và lịch sử** Chứng cứ thu thực tế hoặc hoàn riêng. Khoản dư/muộn không mất bằng chứng khi chưa gắn ghi thu. Hoàn giữ thu gốc và bằng chứng duyệt/hoàn tất.
- **Nguồn** FTX · FR-PAY-001, FR-PAY-002, BR-012, BR-031, BR-032, BR-044, BR-045, BR-046 · K-01, K-16, K-17, K-18, K-19.
- **Quan hệ CDM liên quan** R-35, R-36, R-37, R-38, R-41, R-47. **Quyết định nguồn** DEC-023, DEC-024.
- **PK** `(financial_transaction_id)`.
- **FK** payment_attempt_id → payment_attempt(payment_attempt_id); context_order_id → order(order_id); original_collection_id → order_collection(financial_transaction_id); approved_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (provider_scope, external_reference) chỉ trong vùng tham chiếu giao dịch tiền đã được xác định duy nhất.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| financial_transaction_id | id | Có | PK | Lưu |
| payment_attempt_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| context_order_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| original_collection_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| approved_by_account_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| provider_scope | code | Tùy chọn hoặc theo điều kiện | — | Lưu |
| external_reference | reference | Tùy chọn hoặc theo điều kiện | — | Lưu |
| flow_kind | flow_kind | Có | — | Lưu |
| requested_refund_amount | money | Tùy chọn hoặc theo điều kiện | — | Lưu |
| amount_observed | money | Tùy chọn hoặc theo điều kiện | — | Lưu |
| currency | currency | Có | — | Lưu |
| verification_status | status | Có | — | Lưu |
| reconciliation_status | status | Có | — | Lưu |
| evidence_reference | reference | Tùy chọn hoặc theo điều kiện | — | Lưu |
| occurred_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| recorded_at | instant | Có | — | Lưu |
| approved_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| completed_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-25 · `order_collection`

- **Mục đích và lịch sử** Chỉ tạo khi Financial Transaction là `receipt` đã xác minh, có `amount_observed` bằng `order.amount_due`, cùng đơn vị tiền và đúng Order, và Order chưa có khoản thu hợp lệ. Các liên kết qua lần thử và ngữ cảnh đã xác định phải cùng Order. Khoản không khớp vẫn lưu bằng chứng để đối soát.
- **Nguồn** FTX · FR-PAY-001, FR-PAY-002, BR-012, BR-031, BR-032, BR-044, BR-045, BR-046 · K-01, K-17, K-19.
- **Quan hệ CDM liên quan** R-35, R-36, R-37, R-38, R-41, R-47. **Quyết định nguồn** DEC-023, DEC-024.
- **PK** `(order_id)`.
- **FK** order_id → order(order_id); financial_transaction_id → financial_transaction(financial_transaction_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE financial_transaction_id.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| order_id | id | Có | PK, FK | Lưu |
| financial_transaction_id | id | Có | FK | Lưu |
| credited_at | instant | Có | — | Lưu |

## L-26 · `point_transaction`

- **Mục đích và lịch sử** Lịch sử điểm có dấu âm/dương; nguồn hoàn phải là khoản hoàn thành công. Nguồn trừ đổi truy qua Voucher.
- **Nguồn** PIN · FR-LOYALTY-001, FR-VOUCHER-001, FR-PAY-002, BR-010, BR-011, BR-029, BR-043 · K-01, K-20, K-21.
- **Quan hệ CDM liên quan** R-39, R-40, R-41, R-44. **Quyết định nguồn** DEC-022, DEC-023.
- **PK** `(point_transaction_id)`.
- **FK** customer_account_id → account(account_id); source_order_id → order(order_id); source_refund_id → financial_transaction(financial_transaction_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE source_order_id trong phần cộng; UNIQUE (customer_account_id, source_refund_id) trong phần điều chỉnh khi có.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| point_transaction_id | id | Có | PK | Lưu |
| customer_account_id | id | Có | FK | Lưu |
| source_order_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| source_refund_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| point_kind | point_kind | Có | — | Lưu |
| point_delta | signed_count | Có | — | Lưu |
| recorded_at | instant | Có | — | Lưu |

## L-27 · `voucher_offer`

- **Mục đích và lịch sử** Cấu hình ưu đãi; không tự chọn hiệu lực hoặc quy tắc hoàn chưa duyệt.
- **Nguồn** VOF · FR-VOUCHER-001, BR-011, BR-029, BR-035 · K-01, K-21, K-22.
- **Quan hệ CDM liên quan** R-42. **Quyết định nguồn** DEC-023.
- **PK** `(voucher_offer_id)`.
- **FK** —.
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| voucher_offer_id | id | Có | PK | Lưu |
| title | text | Có | — | Lưu |
| points_required | count | Có | — | Lưu |
| discount_amount | money | Có | — | Lưu |
| min_order_amount | money | Có | — | Lưu |
| offer_status | status | Có | — | Lưu |

## L-28 · `voucher`

- **Mục đích và lịch sử** Cùng chủ với giao dịch điểm nguồn; giữ giảm giá tại phát hành.
- **Nguồn** VOU · FR-VOUCHER-001, BR-011, BR-029, BR-030, BR-035, BR-044 · K-01, K-21, K-22.
- **Quan hệ CDM liên quan** R-42, R-43, R-44, R-45. **Quyết định nguồn** DEC-023.
- **PK** `(voucher_id)`.
- **FK** customer_account_id → account(account_id); voucher_offer_id → voucher_offer(voucher_offer_id); redemption_point_transaction_id → point_transaction(point_transaction_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE redemption_point_transaction_id.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| voucher_id | id | Có | PK | Lưu |
| customer_account_id | id | Có | FK | Lưu |
| voucher_offer_id | id | Có | FK | Lưu |
| redemption_point_transaction_id | id | Có | FK | Lưu |
| issued_at | instant | Có | — | Lưu |
| expires_at | instant | Có | — | Lưu |
| discount_snapshot | money | Có | — | Lưu snapshot |

## L-29 · `voucher_usage`

- **Mục đích và lịch sử** Giữ lịch sử các lượt và căn cứ hoàn đủ. Chưa chốt phần hoàn một phần hoặc tiền muộn.
- **Nguồn** VUS · FR-VOUCHER-001, FR-PAY-001, FR-PAY-002, BR-030, BR-035, BR-044, BR-045 · K-01, K-17, K-22.
- **Quan hệ CDM liên quan** R-45, R-46, R-47. **Quyết định nguồn** DEC-023, DEC-024.
- **PK** `(voucher_usage_id)`.
- **FK** voucher_id → voucher(voucher_id); order_id → order(order_id); restored_from_refund_id → financial_transaction(financial_transaction_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Duy nhất hiệu lực theo voucher và theo Order; duy nhất tác động khôi phục theo nguồn khi áp dụng.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| voucher_usage_id | id | Có | PK | Lưu |
| voucher_id | id | Có | FK | Lưu |
| order_id | id | Có | FK | Lưu |
| restored_from_refund_id | id | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| usage_status | status | Có | — | Lưu |
| held_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| used_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| released_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| restored_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-30 · `tournament`

- **Mục đích và lịch sử** Giải đôi miễn phí, loại trực tiếp trong một chi nhánh.
- **Nguồn** EVT · FR-EVENT-001, BR-013, BR-026, BR-027, BR-047 · K-01, K-23, K-24, K-29.
- **Quan hệ CDM liên quan** R-48, R-49, R-50, R-53. **Quyết định nguồn** DEC-025.
- **PK** `(tournament_id)`.
- **FK** branch_id → branch(branch_id); created_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK | Lưu |
| branch_id | id | Có | FK | Lưu |
| created_by_account_id | id | Có | FK | Lưu |
| registration_opens_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| registration_closes_at | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| team_capacity | count | Có | — | Lưu |
| tournament_status | status | Có | — | Lưu |
| prize_description | text | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-31 · `team`

- **Mục đích và lịch sử** Đội có định danh nội bộ theo giải, giữ vòng đời đăng ký và xét duyệt.
- **Nguồn** TEM · FR-EVENT-001, BR-027, BR-047 · K-01, K-23, K-29.
- **Quan hệ CDM liên quan** R-50, R-51, R-52, R-54, R-56, R-58. **Quyết định nguồn** DEC-025 và phê duyệt bổ sung Mission 06 tại G1.
- **PK** `(tournament_id, team_no)`.
- **FK** tournament_id → tournament(tournament_id); submitted_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| team_no | count | Có | PK | Lưu |
| submitted_by_account_id | id | Có | FK | Lưu |
| team_name | text | Tùy chọn hoặc theo điều kiện | — | Lưu |
| registration_status | status | Có | — | Lưu |
| submitted_at | instant | Có | — | Lưu |

## L-32 · `team_member`

- **Mục đích và lịch sử** PK bảo đảm một Customer một đội trong giải. Customer có tài khoản, không thu giấy tờ bổ sung.
- **Nguồn** MBR · FR-EVENT-001, BR-047 · K-01, K-23.
- **Quan hệ CDM liên quan** R-52. **Quyết định nguồn** DEC-025 và phê duyệt bổ sung Mission 06 tại G1.
- **PK** `(tournament_id, customer_account_id)`.
- **FK** tournament_id, team_no → team(tournament_id, team_no); customer_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| customer_account_id | id | Có | PK, FK | Lưu |
| team_no | count | Có | FK | Lưu |

## L-33 · `match`

- **Mục đích và lịch sử** Trận thực, không tạo trận giả cho BYE; sân đọc từ phân bổ chung.
- **Nguồn** MAT · FR-EVENT-001, FR-COURT-001, BR-003, BR-017, BR-026 · K-01, K-24.
- **Quan hệ CDM liên quan** R-13, R-53, R-54, R-55, R-57, R-59. **Quyết định nguồn** DEC-015, DEC-025.
- **PK** `(tournament_id, match_no)`.
- **FK** tournament_id → tournament(tournament_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Chưa xác lập khóa nghiệp vụ khác.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| match_no | count | Có | PK | Lưu |
| round_no | count | Có | — | Lưu |
| match_status | status | Có | — | Lưu |
| scheduled_start | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |
| scheduled_end | instant | Tùy chọn hoặc theo điều kiện | — | Lưu |

## L-34 · `match_team`

- **Mục đích và lịch sử** Hai suất logic; trận sẵn sàng có đủ hai đội khác nhau.
- **Nguồn** MAT, TEM · FR-EVENT-001, FR-COURT-001, BR-003, BR-017, BR-026, BR-027, BR-047 · K-01, K-24.
- **Quan hệ CDM liên quan** R-13, R-50, R-51, R-52, R-53, R-54, R-55, R-56, R-57, R-58, R-59. **Quyết định nguồn** DEC-015, DEC-025 và phê duyệt bổ sung Mission 06 tại G1.
- **PK** `(tournament_id, match_no, team_slot)`.
- **FK** tournament_id, match_no → match(tournament_id, match_no); tournament_id, team_no → team(tournament_id, team_no).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (tournament_id, match_no, team_no).

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| match_no | count | Có | PK, FK | Lưu |
| team_slot | slot | Có | PK | Lưu |
| team_no | count | Có | FK | Lưu |

## L-35 · `match_result_revision`

- **Mục đích và lịch sử** Đội thắng phải thuộc match_team. Quy cách điểm chi tiết còn mở.
- **Nguồn** RES · FR-EVENT-001, BR-026 · K-01, K-25.
- **Quan hệ CDM liên quan** R-55, R-56. **Quyết định nguồn** DEC-025.
- **PK** `(tournament_id, match_no, revision_no)`.
- **FK** tournament_id, match_no → match(tournament_id, match_no); tournament_id, winner_team_no → team(tournament_id, team_no); recorded_by_account_id → account(account_id).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. Duy nhất revision hiện hành mỗi trận.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| match_no | count | Có | PK, FK | Lưu |
| revision_no | count | Có | PK | Lưu |
| winner_team_no | count | Có | FK | Lưu |
| recorded_by_account_id | id | Có | FK | Lưu |
| score_description | text | Có | — | Lưu |
| recorded_at | instant | Có | — | Lưu |
| is_current | flag | Có | — | Lưu |

## L-36 · `match_progression`

- **Mục đích và lịch sử** Chính xác một nguồn trận hoặc đội BYE, cùng giải, không đường vòng.
- **Nguồn** ADV · FR-EVENT-001, BR-026 · K-01, K-26.
- **Quan hệ CDM liên quan** R-57, R-58, R-59. **Quyết định nguồn** DEC-025.
- **PK** `(tournament_id, target_match_no, target_slot)`.
- **FK** tournament_id, target_match_no → match(tournament_id, match_no); tournament_id, source_match_no → match(tournament_id, match_no); tournament_id, bye_team_no → team(tournament_id, team_no).
- **Khóa ứng viên và duy nhất** PK là khóa ứng viên. UNIQUE (tournament_id, source_match_no) nếu có.

| Thuộc tính | Miền | Bắt buộc | Khóa | Lưu hoặc dẫn xuất |
| --- | --- | --- | --- | --- |
| tournament_id | id | Có | PK, FK | Lưu |
| target_match_no | count | Có | PK, FK | Lưu |
| target_slot | slot | Có | PK | Lưu |
| source_match_no | count | Tùy chọn hoặc theo điều kiện | FK | Lưu |
| bye_team_no | count | Tùy chọn hoặc theo điều kiện | FK | Lưu |

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
