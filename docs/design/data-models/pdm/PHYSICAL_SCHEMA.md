# Lược đồ vật lý SQL Server

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

[Mục lục](README.md) · [Ràng buộc](CONSTRAINTS.md) · [Chỉ mục](INDEXES.md)

Dùng schema `dbo`, tên tiếng Anh snake_case, PK clustered và FK `ON DELETE NO ACTION` / `ON UPDATE NO ACTION`. L-16 dùng `orders` và L-33 dùng `tournament_matches` để tránh tên mơ hồ. Giữ 1:1 với quan hệ LDM và giữ nguyên PK/FK logic. Bổ sung cột vật lý `voucher.redemption_request_id` để thực hiện BR-029 theo phê duyệt Mission 07. Cột hệ thống và trạng thái do tác nhân ghi rõ tại thời điểm thao tác. Chỉ bộ đếm OTP có mặc định 0. Cột Identity dùng seed 1 và increment 1. Khoảng trống ID có thể xuất hiện sau rollback.

| Miền | Quy ước |
| --- | --- |
| Định danh | `BIGINT` cho PK thay thế và FK tương ứng. Số thứ tự miền nghiệp vụ dùng `INT`, thứ ISO thứ Hai = 1 đến Chủ nhật = 7 dùng `TINYINT`, vị trí nhận trận dùng `TINYINT` 1 hoặc 2. |
| Chữ và mã | `NVARCHAR` cho tên, mô tả, email và tham chiếu ngoài. Mã nội bộ dùng `VARCHAR`, đơn vị tiền dùng `CHAR(3)`. Chuẩn hóa trước khi lưu. Dùng collation nhị phân cho số điện thoại/email đã chuẩn hóa để kiểm duy nhất trên giá trị chuẩn và xác minh các biến thể Unicode trong runtime. Khi dùng mã ngoài phân biệt chữ hoa/thường, dùng collation nhị phân dành cho cột tham chiếu, ví dụ `Latin1_General_100_BIN2`. Không chuẩn hóa ID của cổng khi hợp đồng chưa cho phép. |
| Tiền và số lượng | `DECIMAL(19,4)` và `BigDecimal` cho tiền. Scale 4 là khả năng lưu, không tự đặt bước làm tròn hay số lẻ của từng loại tiền. Chốt `amount_due` theo chính sách được duyệt, rồi so sánh chính xác tiền và đơn vị đã xác minh trước khi ghi thu. Không làm tròn đầu vào sai số để biến thành khoản hợp lệ. `DECIMAL(12,3)` cho lượng theo đơn vị của Order Item. |
| Thời gian | `DATE` và `TIME(0)` cho ngày/giờ địa phương của mẫu lịch và biểu giá, múi giờ `Asia/Ho_Chi_Minh`. `DATETIME2(3)` cho mốc UTC, giữ độ chính xác mili giây. Tính ranh giới lịch nghiệp vụ trong múi giờ địa phương rồi chuyển sang UTC. |
| Bằng chứng | Verifier OTP nhị phân được bảo vệ, mật khẩu chỉ lưu chuỗi hash đã mã hóa theo bộ xác minh. Tham chiếu bằng chứng không chứa bí mật hoặc dữ liệu bản rõ nhạy cảm. |
| Trạng thái | `BIT` cho cờ đúng/sai. Dùng mã chuỗi theo [CHECK](CONSTRAINTS.md) và ánh xạ ứng dụng ổn định. Các chuyển trạng thái chưa duyệt vẫn mở. |

## Ánh xạ Spring Data JPA/Hibernate

- Dùng `Long` và `GenerationType.IDENTITY` cho PK thay thế. Dùng `@MapsId` cho `order_collection.order_id`, là PK dùng chung với Order. Không gán ID tự sinh cho khóa ghép hoặc khóa dùng chung.
- `team`, `team_member`, `tournament_matches`, `match_team`, `match_result_revision`, `match_progression` dùng `@EmbeddedId` có đầy đủ thành phần PK và phép so sánh nhất quán, hoặc `@IdClass` tương đương. Gán một nguồn ghi cho mỗi cột khóa, các association chồng cột như `tournament_id` dùng ánh xạ chỉ đọc hoặc `@MapsId` nếu chia sẻ PK phù hợp. FK tới `order_collection.financial_transaction_id` trỏ cột UNIQUE thay vì ID của entity, khai báo cột đích rõ hoặc giữ ID ngoại dưới dạng scalar và dùng truy vấn tường minh.
- Dùng `LocalDate`/`LocalTime` cho lịch địa phương, `Instant` với cấu hình lưu/đọc UTC ổn định cho mốc tuyệt đối, `BigDecimal` có precision/scale tường minh và `Boolean` cho BIT. Dùng converter cho mã trạng thái chữ thường nếu tên enum Java khác mã lưu. Kiểm tra round-trip với driver và Hibernate thực tế.
- Kiểm soát schema bằng hiện vật triển khai Mission 08. Tắt tự sinh/sửa schema từ ORM trên môi trường dùng chung và đối chiếu ánh xạ sau khi triển khai. Truy vấn khóa gốc dùng cùng kết nối và transaction với thay đổi dữ liệu.

## Bảng và cột

Tên FK đánh số theo thứ tự trong từng quan hệ LDM. Cột đích ghép giữ đúng thứ tự nguồn.

### L-01 · `account`

Nguồn ACC · FR-AUTH-001, BR-001, BR-024, BR-036 · K-01, K-03, K-04, K-05.

**Mục đích và lịch sử** Giữ vai trò và nhánh hiện tại, dấu xác minh và trạng thái khóa.

**CHECK** `CK_account_role`, `CK_account_account_status`, `CK_account_role_branch`, `CK_account_customer_phone`. **Khóa và chỉ mục ngoài PK** `UX_account_12`, `UX_account_13`.

**PK** `PK_account` (`account_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `account_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `role` | `VARCHAR(16)` | Không | Ghi tường minh |
| `staff_branch_id` | `BIGINT` | Có | Ghi tường minh |
| `phone_normalized` | `NVARCHAR(32)` | Có | Ghi tường minh |
| `email_normalized` | `NVARCHAR(254)` | Có | Ghi tường minh |
| `password_hash` | `VARCHAR(255)` | Không | Ghi tường minh |
| `account_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `email_verified_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_account_1` | `staff_branch_id` | `branch(branch_id)` |

### L-02 · `account_verification`

Nguồn ACC · FR-AUTH-001, BR-001, BR-024, BR-036 · K-01, K-03, K-05.

**Mục đích và lịch sử** Account có thể chưa được cấp khi đăng ký. Khôi phục phải gắn Account và email đã xác minh. Verifier không phải OTP bản rõ.

**CHECK** `CK_account_verification_purpose`, `CK_account_verification_window`, `CK_account_verification_reset_owner`, `CK_account_verification_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_account_verification` (`verification_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `verification_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `account_id` | `BIGINT` | Có | Ghi tường minh |
| `target_email_normalized` | `NVARCHAR(254)` | Không | Ghi tường minh |
| `purpose` | `VARCHAR(32)` | Không | Ghi tường minh |
| `otp_verifier` | `VARBINARY(256)` | Không | Ghi tường minh |
| `issued_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `expires_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `consumed_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `failed_attempts` | `INT` | Không | 0 |
| `resend_count` | `INT` | Không | 0 |
| `last_sent_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_account_verification_1` | `account_id` | `account(account_id)` |

### L-03 · `branch`

Nguồn BRN · FR-BRANCH-001, BR-001, BR-002, BR-037 · K-01, K-04.

**Mục đích và lịch sử** Chi nhánh của sân, Staff, Order và giải.

**CHECK** `CK_branch_operating_status`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_branch` (`branch_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `branch_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `name` | `NVARCHAR(160)` | Không | Ghi tường minh |
| `operating_status` | `VARCHAR(32)` | Không | Ghi tường minh |

Bảng này không khai báo FK.

### L-04 · `court_type`

Nguồn CTY · FR-COURT-001, FR-BOOK-002, BR-004, BR-005, BR-019 · K-01.

**Mục đích và lịch sử** Loại sân khách chọn.

**CHECK** Không có CHECK riêng ở cấp bảng. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_court_type` (`court_type_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `court_type_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `name` | `NVARCHAR(160)` | Không | Ghi tường minh |
| `description` | `NVARCHAR(1000)` | Có | Ghi tường minh |

Bảng này không khai báo FK.

### L-05 · `court`

Nguồn CRT · FR-COURT-001, FR-BOOK-001, BR-003, BR-005, BR-017 · K-01, K-07.

**Mục đích và lịch sử** Giữ mã nghiệp vụ ổn định phục vụ thứ tự phân sân.

**CHECK** `CK_court_court_status`. **Khóa và chỉ mục ngoài PK** `UQ_court_01`, `IX_court_25`.

**PK** `PK_court` (`court_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `court_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `court_type_id` | `BIGINT` | Không | Ghi tường minh |
| `court_code` | `NVARCHAR(64)` | Không | Ghi tường minh |
| `court_status` | `VARCHAR(32)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_court_1` | `branch_id` | `branch(branch_id)` |
| `FK_court_2` | `court_type_id` | `court_type(court_type_id)` |

### L-06 · `operating_hours`

Nguồn HRS · FR-BRANCH-001, FR-BOOK-002, BR-002, BR-016, BR-037 · K-01, K-07.

**Mục đích và lịch sử** Giờ hoạt động theo ngày; đổi giờ kiểm Booking hiện hữu.

**CHECK** `CK_operating_hours_ordered_interval`, `CK_operating_hours_values`. **Khóa và chỉ mục ngoài PK** `UQ_operating_hours_02`.

**PK** `PK_operating_hours` (`operating_hours_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `operating_hours_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `weekday` | `TINYINT` | Không | Ghi tường minh |
| `opens_at` | `TIME(0)` | Không | Ghi tường minh |
| `closes_at` | `TIME(0)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_operating_hours_1` | `branch_id` | `branch(branch_id)` |

### L-07 · `pricing_rule`

Nguồn PRC · FR-PRICE-001, FR-BOOK-001, BR-004, BR-016, BR-037 · K-01, K-10.

**Mục đích và lịch sử** Chống giao nhau cả khung giá và hiệu lực áp cùng phạm vi.

**CHECK** `CK_pricing_rule_day_group`, `CK_pricing_rule_effective_bounds`, `CK_pricing_rule_ordered_interval`, `CK_pricing_rule_values`. **Khóa và chỉ mục ngoài PK** `UQ_pricing_rule_03`.

**PK** `PK_pricing_rule` (`pricing_rule_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `pricing_rule_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `court_type_id` | `BIGINT` | Không | Ghi tường minh |
| `day_group` | `VARCHAR(32)` | Không | Ghi tường minh |
| `starts_at` | `TIME(0)` | Không | Ghi tường minh |
| `ends_at` | `TIME(0)` | Không | Ghi tường minh |
| `effective_from` | `DATE` | Không | Ghi tường minh |
| `effective_until` | `DATE` | Có | Ghi tường minh |
| `block_price` | `DECIMAL(19,4)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_pricing_rule_1` | `branch_id` | `branch(branch_id)` |
| `FK_pricing_rule_2` | `court_type_id` | `court_type(court_type_id)` |

### L-08 · `maintenance`

Nguồn MNT · FR-COURT-001, BR-003, BR-017 · K-01, K-10.

**Mục đích và lịch sử** Mục đích bảo trì; thời gian/sân chặn lấy qua Allocation.

**CHECK** `CK_maintenance_maintenance_status`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_maintenance` (`maintenance_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `maintenance_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `reason` | `NVARCHAR(1000)` | Không | Ghi tường minh |
| `maintenance_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `created_by_account_id` | `BIGINT` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_maintenance_1` | `created_by_account_id` | `account(account_id)` |

### L-09 · `court_allocation`

Nguồn ALL · FR-COURT-001, FR-BOOK-001, FR-EVENT-001, BR-003, BR-005, BR-017, BR-019, BR-038, BR-045 · K-01, K-02, K-06, K-07, K-08, K-18, K-24.

**Mục đích và lịch sử** Lưu từng phân bổ và tình trạng hiệu lực. Các trường Match cùng có hoặc cùng trống; đúng một mục đích.

**CHECK** `CK_court_allocation_allocation_status`, `CK_court_allocation_match_pair`, `CK_court_allocation_one_owner`, `CK_court_allocation_hold`, `CK_court_allocation_ordered_interval`, `CK_court_allocation_values`. **Khóa và chỉ mục ngoài PK** `IX_court_allocation_26`, `IX_court_allocation_27`.

**PK** `PK_court_allocation` (`allocation_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `allocation_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `court_id` | `BIGINT` | Không | Ghi tường minh |
| `booking_id` | `BIGINT` | Có | Ghi tường minh |
| `maintenance_id` | `BIGINT` | Có | Ghi tường minh |
| `match_tournament_id` | `BIGINT` | Có | Ghi tường minh |
| `match_no` | `INT` | Có | Ghi tường minh |
| `starts_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `ends_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `allocation_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `hold_expires_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `released_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_court_allocation_1` | `court_id` | `court(court_id)` |
| `FK_court_allocation_2` | `booking_id` | `booking(booking_id)` |
| `FK_court_allocation_3` | `maintenance_id` | `maintenance(maintenance_id)` |
| `FK_court_allocation_4` | `match_tournament_id`, `match_no` | `tournament_matches(tournament_id, match_no)` |

### L-10 · `booking`

Nguồn BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-07, K-08, K-09, K-10, K-12, K-13.

**Mục đích và lịch sử** Giá xác nhận và trạng thái hiện hành; ngữ cảnh walk-in độc lập Account thao tác.

**CHECK** `CK_booking_booking_status`, `CK_booking_collection_mode`, `CK_booking_source_kind`, `CK_booking_walk_in`, `CK_booking_ordered_interval`, `CK_booking_values`. **Khóa và chỉ mục ngoài PK** `UX_booking_14`, `IX_booking_30`.

**PK** `PK_booking` (`booking_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `booking_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `court_type_id` | `BIGINT` | Không | Ghi tường minh |
| `occurrence_id` | `BIGINT` | Có | Ghi tường minh |
| `customer_account_id` | `BIGINT` | Có | Ghi tường minh |
| `created_by_account_id` | `BIGINT` | Có | Ghi tường minh |
| `walk_in_name` | `NVARCHAR(160)` | Có | Ghi tường minh |
| `walk_in_phone` | `NVARCHAR(32)` | Có | Ghi tường minh |
| `source_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `requested_court_count` | `INT` | Không | Ghi tường minh |
| `starts_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `ends_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `booking_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `collection_mode` | `VARCHAR(32)` | Không | Ghi tường minh |
| `confirmed_total` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `confirmed_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `checked_in_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `checked_out_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_booking_1` | `branch_id` | `branch(branch_id)` |
| `FK_booking_2` | `court_type_id` | `court_type(court_type_id)` |
| `FK_booking_3` | `occurrence_id` | `recurring_occurrence(occurrence_id)` |
| `FK_booking_4` | `customer_account_id` | `account(account_id)` |
| `FK_booking_5` | `created_by_account_id` | `account(account_id)` |

### L-11 · `booking_history`

Nguồn BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-08, K-27, K-28.

**Mục đích và lịch sử** Dấu vết hủy/đổi và giá tại thời điểm thay đổi. Không ghi đè lịch sử phân bổ.

**CHECK** `CK_booking_history_values`. **Khóa và chỉ mục ngoài PK** `IX_booking_history_31`.

**PK** `PK_booking_history` (`booking_history_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `booking_history_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `booking_id` | `BIGINT` | Không | Ghi tường minh |
| `actor_account_id` | `BIGINT` | Có | Ghi tường minh |
| `event_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `happened_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `status_before` | `VARCHAR(32)` | Có | Ghi tường minh |
| `status_after` | `VARCHAR(32)` | Có | Ghi tường minh |
| `starts_before` | `DATETIME2(3)` | Có | Ghi tường minh |
| `ends_before` | `DATETIME2(3)` | Có | Ghi tường minh |
| `starts_after` | `DATETIME2(3)` | Có | Ghi tường minh |
| `ends_after` | `DATETIME2(3)` | Có | Ghi tường minh |
| `price_before` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `price_after` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `reason` | `NVARCHAR(1000)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_booking_history_1` | `booking_id` | `booking(booking_id)` |
| `FK_booking_history_2` | `actor_account_id` | `account(account_id)` |

### L-12 · `booking_price_block`

Nguồn BKG · FR-BOOK-001, FR-REC-001, BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 · K-01, K-10, K-11, K-28.

**Mục đích và lịch sử** Snapshot chi tiết theo block. history_id nếu có phải thuộc cùng Booking; bản đầu có thể trống history_id.

**CHECK** `CK_booking_price_block_values`. **Khóa và chỉ mục ngoài PK** `UX_booking_price_block_15`, `UX_booking_price_block_16`.

**PK** `PK_booking_price_block` (`booking_price_block_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `booking_price_block_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `booking_id` | `BIGINT` | Không | Ghi tường minh |
| `pricing_rule_id` | `BIGINT` | Có | Ghi tường minh |
| `history_id` | `BIGINT` | Có | Ghi tường minh |
| `block_starts_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `court_quantity` | `INT` | Không | Ghi tường minh |
| `block_unit_price` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `block_amount` | `DECIMAL(19,4)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_booking_price_block_1` | `booking_id` | `booking(booking_id)` |
| `FK_booking_price_block_2` | `pricing_rule_id` | `pricing_rule(pricing_rule_id)` |
| `FK_booking_price_block_3` | `history_id` | `booking_history(booking_history_id)` |

### L-13 · `recurring_series`

Nguồn SER · FR-REC-001, BR-006, BR-033, BR-034 · K-01, K-09.

**Mục đích và lịch sử** Mẫu lặp vẫn còn dù chưa sinh Booking.

**CHECK** `CK_recurring_series_series_status`, `CK_recurring_series_period`, `CK_recurring_series_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_recurring_series` (`series_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `series_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `court_type_id` | `BIGINT` | Không | Ghi tường minh |
| `requested_by_account_id` | `BIGINT` | Có | Ghi tường minh |
| `period_start` | `DATE` | Không | Ghi tường minh |
| `period_end` | `DATE` | Không | Ghi tường minh |
| `court_quantity` | `INT` | Không | Ghi tường minh |
| `series_status` | `VARCHAR(32)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_recurring_series_1` | `branch_id` | `branch(branch_id)` |
| `FK_recurring_series_2` | `court_type_id` | `court_type(court_type_id)` |
| `FK_recurring_series_3` | `requested_by_account_id` | `account(account_id)` |

### L-14 · `recurring_slot`

Nguồn SLT · FR-REC-001, BR-006, BR-033 · K-01, K-09.

**Mục đích và lịch sử** Có nhiều thứ và nhiều khung cùng thứ; không sửa mất ý nghĩa slot đã có buổi.

**CHECK** `CK_recurring_slot_ordered_interval`, `CK_recurring_slot_values`. **Khóa và chỉ mục ngoài PK** `UQ_recurring_slot_04`.

**PK** `PK_recurring_slot` (`slot_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `slot_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `series_id` | `BIGINT` | Không | Ghi tường minh |
| `weekday` | `TINYINT` | Không | Ghi tường minh |
| `starts_at` | `TIME(0)` | Không | Ghi tường minh |
| `ends_at` | `TIME(0)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_recurring_slot_1` | `series_id` | `recurring_series(series_id)` |

### L-15 · `recurring_occurrence`

Nguồn OCC · FR-REC-001, FR-BOOK-001, BR-006, BR-018, BR-033, BR-034 · K-01, K-09.

**Mục đích và lịch sử** slot_id xác định chuỗi. Giữ danh tính gốc khi đổi/hủy.

**CHECK** `CK_recurring_occurrence_occurrence_status`, `CK_recurring_occurrence_ordered_interval`. **Khóa và chỉ mục ngoài PK** `UQ_recurring_occurrence_05`.

**PK** `PK_recurring_occurrence` (`occurrence_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `occurrence_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `slot_id` | `BIGINT` | Không | Ghi tường minh |
| `original_play_date` | `DATE` | Không | Ghi tường minh |
| `original_starts_at` | `TIME(0)` | Không | Ghi tường minh |
| `original_ends_at` | `TIME(0)` | Không | Ghi tường minh |
| `occurrence_status` | `VARCHAR(32)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_recurring_occurrence_1` | `slot_id` | `recurring_slot(slot_id)` |

### L-16 · `orders`

Nguồn ORD · FR-ORDER-001, FR-PAY-001, FR-LOYALTY-001, BR-007, BR-010, BR-012, BR-025, BR-040 · K-01, K-12, K-13, K-27, K-28.

**Mục đích và lịch sử** Giữ số tiền đã thu theo lịch sử; khoản thu hợp lệ truy qua order_collection.

**CHECK** `CK_orders_order_kind`, `CK_orders_order_status`, `CK_orders_booking_kind`, `CK_orders_values`. **Khóa và chỉ mục ngoài PK** `UX_orders_17`, `IX_orders_32`.

**PK** `PK_orders` (`order_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `order_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `booking_id` | `BIGINT` | Có | Ghi tường minh |
| `customer_account_id` | `BIGINT` | Có | Ghi tường minh |
| `created_by_account_id` | `BIGINT` | Có | Ghi tường minh |
| `service_guest_name` | `NVARCHAR(160)` | Có | Ghi tường minh |
| `service_guest_phone` | `NVARCHAR(32)` | Có | Ghi tường minh |
| `order_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `order_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `amount_due` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `currency` | `CHAR(3)` | Không | Ghi tường minh |
| `service_completed_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `created_at` | `DATETIME2(3)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_orders_1` | `branch_id` | `branch(branch_id)` |
| `FK_orders_2` | `booking_id` | `booking(booking_id)` |
| `FK_orders_3` | `customer_account_id` | `account(account_id)` |
| `FK_orders_4` | `created_by_account_id` | `account(account_id)` |

### L-17 · `order_item`

Nguồn ITM · FR-ORDER-001, FR-SERVICE-001, FR-COACH-001, BR-007, BR-009, BR-040, BR-041 · K-01, K-14, K-28.

**Mục đích và lịch sử** Khoản sân dùng Booking của Order; phí HLV dùng FK HLV; vợt/nước dùng FK chào dịch vụ. Giữ giá/mức lượng lịch sử.

**CHECK** `CK_order_item_item_kind`, `CK_order_item_fulfillment_status`, `CK_order_item_source`, `CK_order_item_returned`, `CK_order_item_values`. **Khóa và chỉ mục ngoài PK** `IX_order_item_33`.

**PK** `PK_order_item` (`order_item_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `order_item_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `order_id` | `BIGINT` | Không | Ghi tường minh |
| `item_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `branch_service_offering_id` | `BIGINT` | Có | Ghi tường minh |
| `coach_reservation_id` | `BIGINT` | Có | Ghi tường minh |
| `quantity` | `DECIMAL(12,3)` | Không | Ghi tường minh |
| `unit_price` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `line_amount` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `availability_confirmed_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `confirmed_by_account_id` | `BIGINT` | Có | Ghi tường minh |
| `fulfillment_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `served_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `returned_quantity` | `DECIMAL(12,3)` | Có | Ghi tường minh |
| `returned_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_order_item_1` | `order_id` | `orders(order_id)` |
| `FK_order_item_2` | `branch_service_offering_id` | `branch_service_offering(branch_service_offering_id)` |
| `FK_order_item_3` | `coach_reservation_id` | `coach_reservation(coach_reservation_id)` |
| `FK_order_item_4` | `confirmed_by_account_id` | `account(account_id)` |

### L-18 · `service`

Nguồn SVC · FR-SERVICE-001, BR-008, BR-041 · K-01, K-14.

**Mục đích và lịch sử** Danh mục thuê/bán, không giữ số lượng kho.

**CHECK** `CK_service_service_kind`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_service` (`service_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `service_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `name` | `NVARCHAR(160)` | Không | Ghi tường minh |
| `service_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `unit_label` | `NVARCHAR(160)` | Không | Ghi tường minh |

Bảng này không khai báo FK.

### L-19 · `branch_service_offering`

Nguồn OFR · FR-SERVICE-001, FR-ORDER-001, BR-008, BR-040, BR-041 · K-01, K-14.

**Mục đích và lịch sử** Khả dụng cấu hình tại chi nhánh khác với Staff xác nhận trước thu từng khoản.

**CHECK** `CK_branch_service_offering_availability_status`, `CK_branch_service_offering_values`. **Khóa và chỉ mục ngoài PK** `UQ_branch_service_offering_06`.

**PK** `PK_branch_service_offering` (`branch_service_offering_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `branch_service_offering_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `service_id` | `BIGINT` | Không | Ghi tường minh |
| `unit_price` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `availability_status` | `VARCHAR(32)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_branch_service_offering_1` | `branch_id` | `branch(branch_id)` |
| `FK_branch_service_offering_2` | `service_id` | `service(service_id)` |

### L-20 · `coach`

Nguồn COA · FR-COACH-001, BR-009, BR-028, BR-042 · K-01, K-15.

**Mục đích và lịch sử** HLV một chi nhánh và không có vai trò đăng nhập.

**CHECK** `CK_coach_coach_status`, `CK_coach_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_coach` (`coach_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `coach_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `name` | `NVARCHAR(160)` | Không | Ghi tường minh |
| `coach_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `current_hourly_price` | `DECIMAL(19,4)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_coach_1` | `branch_id` | `branch(branch_id)` |

### L-21 · `coach_availability`

Nguồn COA · FR-COACH-001, BR-009, BR-028, BR-042 · K-01, K-15.

**Mục đích và lịch sử** Nhiều ngày và khung giờ; khả dụng thực phải xét lịch thuê hiệu lực.

**CHECK** `CK_coach_availability_ordered_interval`, `CK_coach_availability_values`. **Khóa và chỉ mục ngoài PK** `UQ_coach_availability_07`.

**PK** `PK_coach_availability` (`coach_availability_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `coach_availability_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `coach_id` | `BIGINT` | Không | Ghi tường minh |
| `weekday` | `TINYINT` | Không | Ghi tường minh |
| `starts_at` | `TIME(0)` | Không | Ghi tường minh |
| `ends_at` | `TIME(0)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_coach_availability_1` | `coach_id` | `coach(coach_id)` |

### L-22 · `coach_reservation`

Nguồn CRS · FR-COACH-001, FR-BOOK-001, FR-ORDER-001, BR-007, BR-009, BR-028, BR-042 · K-01, K-15.

**Mục đích và lịch sử** Sân và HLV đặt chung phải được giữ đủ trước khi xác nhận.

**CHECK** `CK_coach_reservation_reservation_status`, `CK_coach_reservation_hold`, `CK_coach_reservation_ordered_interval`, `CK_coach_reservation_values`. **Khóa và chỉ mục ngoài PK** `IX_coach_reservation_28`, `IX_coach_reservation_29`.

**PK** `PK_coach_reservation` (`coach_reservation_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `coach_reservation_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `coach_id` | `BIGINT` | Không | Ghi tường minh |
| `booking_id` | `BIGINT` | Không | Ghi tường minh |
| `starts_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `ends_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `reservation_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `hold_expires_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `hourly_price_snapshot` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `confirmed_fee` | `DECIMAL(19,4)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_coach_reservation_1` | `coach_id` | `coach(coach_id)` |
| `FK_coach_reservation_2` | `booking_id` | `booking(booking_id)` |

### L-23 · `payment_attempt`

Nguồn PAT · FR-PAY-001, BR-012, BR-031, BR-045 · K-01, K-16, K-18.

**Mục đích và lịch sử** Lưu lần lỗi hay chờ; không tạo lần mới khi kết quả trước còn chưa rõ.

**CHECK** `CK_payment_attempt_attempt_status`, `CK_payment_attempt_values`. **Khóa và chỉ mục ngoài PK** `UQ_payment_attempt_08`, `IX_payment_attempt_34`.

**PK** `PK_payment_attempt` (`payment_attempt_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `payment_attempt_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `order_id` | `BIGINT` | Không | Ghi tường minh |
| `channel` | `VARCHAR(32)` | Không | Ghi tường minh |
| `requested_amount` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `request_reference` | `NVARCHAR(200)` | Không | Ghi tường minh |
| `provider_attempt_reference` | `NVARCHAR(200)` | Có | Ghi tường minh |
| `attempt_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `requested_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `resolved_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_payment_attempt_1` | `order_id` | `orders(order_id)` |

### L-24 · `financial_transaction`

Nguồn FTX · FR-PAY-001, FR-PAY-002, BR-012, BR-031, BR-032, BR-044, BR-045, BR-046 · K-01, K-16, K-17, K-18, K-19.

**Mục đích và lịch sử** Chứng cứ thu thực tế hoặc hoàn riêng. Khoản dư/muộn không mất bằng chứng khi chưa gắn ghi thu. Hoàn giữ thu gốc và bằng chứng duyệt/hoàn tất.

**CHECK** `CK_financial_transaction_flow_kind`, `CK_financial_transaction_verification_status`, `CK_financial_transaction_reconciliation_status`, `CK_financial_transaction_flow_origin`, `CK_financial_transaction_refund_completion`, `CK_financial_transaction_values`. **Khóa và chỉ mục ngoài PK** `IX_financial_transaction_35`, `IX_financial_transaction_36`.

**PK** `PK_financial_transaction` (`financial_transaction_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `financial_transaction_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `payment_attempt_id` | `BIGINT` | Có | Ghi tường minh |
| `context_order_id` | `BIGINT` | Có | Ghi tường minh |
| `original_collection_id` | `BIGINT` | Có | Ghi tường minh |
| `approved_by_account_id` | `BIGINT` | Có | Ghi tường minh |
| `provider_scope` | `NVARCHAR(64)` | Có | Ghi tường minh |
| `external_reference` | `NVARCHAR(200)` | Có | Ghi tường minh |
| `flow_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `requested_refund_amount` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `amount_observed` | `DECIMAL(19,4)` | Có | Ghi tường minh |
| `currency` | `CHAR(3)` | Không | Ghi tường minh |
| `verification_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `reconciliation_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `evidence_reference` | `NVARCHAR(500)` | Có | Ghi tường minh |
| `occurred_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `recorded_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `approved_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `completed_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_financial_transaction_1` | `payment_attempt_id` | `payment_attempt(payment_attempt_id)` |
| `FK_financial_transaction_2` | `context_order_id` | `orders(order_id)` |
| `FK_financial_transaction_3` | `original_collection_id` | `order_collection(financial_transaction_id)` |
| `FK_financial_transaction_4` | `approved_by_account_id` | `account(account_id)` |

### L-25 · `order_collection`

Nguồn FTX · FR-PAY-001, FR-PAY-002, BR-012, BR-031, BR-032, BR-044, BR-045, BR-046 · K-01, K-17, K-19.

**Mục đích và lịch sử** Chỉ tạo khi Financial Transaction là `receipt` đã xác minh, có `amount_observed` bằng `order.amount_due`, cùng đơn vị tiền và đúng Order, và Order chưa có khoản thu hợp lệ. Các liên kết qua lần thử và ngữ cảnh đã xác định phải cùng Order. Khoản không khớp vẫn lưu bằng chứng để đối soát.

**CHECK** Không có CHECK riêng ở cấp bảng. **Khóa và chỉ mục ngoài PK** `UQ_order_collection_09`.

**PK** `PK_order_collection` (`order_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `order_id` | `BIGINT` | Không | Ghi tường minh |
| `financial_transaction_id` | `BIGINT` | Không | Ghi tường minh |
| `credited_at` | `DATETIME2(3)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_order_collection_1` | `order_id` | `orders(order_id)` |
| `FK_order_collection_2` | `financial_transaction_id` | `financial_transaction(financial_transaction_id)` |

### L-26 · `point_transaction`

Nguồn PIN · FR-LOYALTY-001, FR-VOUCHER-001, FR-PAY-002, BR-010, BR-011, BR-029, BR-043 · K-01, K-20, K-21.

**Mục đích và lịch sử** Lịch sử điểm có dấu âm/dương; nguồn hoàn phải là khoản hoàn thành công. Nguồn trừ đổi truy qua Voucher.

**CHECK** `CK_point_transaction_point_kind`, `CK_point_transaction_kind_source`. **Khóa và chỉ mục ngoài PK** `UX_point_transaction_18`, `UX_point_transaction_19`, `IX_point_transaction_37`.

**PK** `PK_point_transaction` (`point_transaction_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `point_transaction_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `customer_account_id` | `BIGINT` | Không | Ghi tường minh |
| `source_order_id` | `BIGINT` | Có | Ghi tường minh |
| `source_refund_id` | `BIGINT` | Có | Ghi tường minh |
| `point_kind` | `VARCHAR(32)` | Không | Ghi tường minh |
| `point_delta` | `INT` | Không | Ghi tường minh |
| `recorded_at` | `DATETIME2(3)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_point_transaction_1` | `customer_account_id` | `account(account_id)` |
| `FK_point_transaction_2` | `source_order_id` | `orders(order_id)` |
| `FK_point_transaction_3` | `source_refund_id` | `financial_transaction(financial_transaction_id)` |

### L-27 · `voucher_offer`

Nguồn VOF · FR-VOUCHER-001, BR-011, BR-029, BR-035 · K-01, K-21, K-22.

**Mục đích và lịch sử** Cấu hình ưu đãi; không tự chọn hiệu lực hoặc quy tắc hoàn chưa duyệt.

**CHECK** `CK_voucher_offer_offer_status`, `CK_voucher_offer_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_voucher_offer` (`voucher_offer_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `voucher_offer_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `title` | `NVARCHAR(160)` | Không | Ghi tường minh |
| `points_required` | `INT` | Không | Ghi tường minh |
| `discount_amount` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `min_order_amount` | `DECIMAL(19,4)` | Không | Ghi tường minh |
| `offer_status` | `VARCHAR(32)` | Không | Ghi tường minh |

Bảng này không khai báo FK.

### L-28 · `voucher`

Nguồn VOU · FR-VOUCHER-001, BR-011, BR-029, BR-030, BR-035, BR-044 · K-01, K-21, K-22.

**Mục đích và lịch sử** Cùng chủ với giao dịch điểm nguồn; giữ giảm giá tại phát hành.

**CHECK** `CK_voucher_ordered_interval`, `CK_voucher_values`. **Khóa và chỉ mục ngoài PK** `UQ_voucher_10`, `UQ_voucher_42`, `IX_voucher_38`.

`redemption_request_id` là UUID bất biến do bên gửi tạo và dùng lại khi gửi lại. Ánh xạ Java `UUID` với SQL Server `UNIQUEIDENTIFIER`. `voucher_offer_id` giữ ưu đãi gốc để so nội dung yêu cầu. Khóa duy nhất áp dụng cả khi voucher đã dùng hoặc hết hạn.

**PK** `PK_voucher` (`voucher_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `voucher_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `customer_account_id` | `BIGINT` | Không | Ghi tường minh |
| `voucher_offer_id` | `BIGINT` | Không | Ghi tường minh |
| `redemption_point_transaction_id` | `BIGINT` | Không | Ghi tường minh |
| `redemption_request_id` | `UNIQUEIDENTIFIER` | Không | Bên gửi cấp trước lần gọi đầu tiên |
| `issued_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `expires_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `discount_snapshot` | `DECIMAL(19,4)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_voucher_1` | `customer_account_id` | `account(account_id)` |
| `FK_voucher_2` | `voucher_offer_id` | `voucher_offer(voucher_offer_id)` |
| `FK_voucher_3` | `redemption_point_transaction_id` | `point_transaction(point_transaction_id)` |

### L-29 · `voucher_usage`

Nguồn VUS · FR-VOUCHER-001, FR-PAY-001, FR-PAY-002, BR-030, BR-035, BR-044, BR-045 · K-01, K-17, K-22.

**Mục đích và lịch sử** Giữ lịch sử các lượt và căn cứ hoàn đủ. Chưa chốt phần hoàn một phần hoặc tiền muộn.

**CHECK** `CK_voucher_usage_usage_status`, `CK_voucher_usage_restoration_source`. **Khóa và chỉ mục ngoài PK** `UX_voucher_usage_20`, `UX_voucher_usage_21`, `UX_voucher_usage_22`, `IX_voucher_usage_39`.

**PK** `PK_voucher_usage` (`voucher_usage_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `voucher_usage_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `voucher_id` | `BIGINT` | Không | Ghi tường minh |
| `order_id` | `BIGINT` | Không | Ghi tường minh |
| `restored_from_refund_id` | `BIGINT` | Có | Ghi tường minh |
| `usage_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `held_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `used_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `released_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `restored_at` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_voucher_usage_1` | `voucher_id` | `voucher(voucher_id)` |
| `FK_voucher_usage_2` | `order_id` | `orders(order_id)` |
| `FK_voucher_usage_3` | `restored_from_refund_id` | `financial_transaction(financial_transaction_id)` |

### L-30 · `tournament`

Nguồn EVT · FR-EVENT-001, BR-013, BR-026, BR-027, BR-047 · K-01, K-23, K-24, K-29.

**Mục đích và lịch sử** Giải đôi miễn phí, loại trực tiếp trong một chi nhánh.

**CHECK** `CK_tournament_tournament_status`, `CK_tournament_optional_interval`, `CK_tournament_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_tournament` (`tournament_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | IDENTITY(1,1) |
| `branch_id` | `BIGINT` | Không | Ghi tường minh |
| `created_by_account_id` | `BIGINT` | Không | Ghi tường minh |
| `registration_opens_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `registration_closes_at` | `DATETIME2(3)` | Có | Ghi tường minh |
| `team_capacity` | `INT` | Không | Ghi tường minh |
| `tournament_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `prize_description` | `NVARCHAR(1000)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_tournament_1` | `branch_id` | `branch(branch_id)` |
| `FK_tournament_2` | `created_by_account_id` | `account(account_id)` |

### L-31 · `team`

Nguồn TEM · FR-EVENT-001, BR-027, BR-047 · K-01, K-23, K-29.

**Mục đích và lịch sử** Đội có định danh nội bộ theo giải, giữ vòng đời đăng ký và xét duyệt.

**CHECK** `CK_team_registration_status`, `CK_team_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_team` (`tournament_id`, `team_no`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `team_no` | `INT` | Không | Ghi tường minh |
| `submitted_by_account_id` | `BIGINT` | Không | Ghi tường minh |
| `team_name` | `NVARCHAR(160)` | Có | Ghi tường minh |
| `registration_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `submitted_at` | `DATETIME2(3)` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_team_1` | `tournament_id` | `tournament(tournament_id)` |
| `FK_team_2` | `submitted_by_account_id` | `account(account_id)` |

### L-32 · `team_member`

Nguồn MBR · FR-EVENT-001, BR-047 · K-01, K-23.

**Mục đích và lịch sử** PK bảo đảm một Customer một đội trong giải. Customer có tài khoản, không thu giấy tờ bổ sung.

**CHECK** `CK_team_member_values`. **Khóa và chỉ mục ngoài PK** `IX_team_member_40`.

**PK** `PK_team_member` (`tournament_id`, `customer_account_id`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `customer_account_id` | `BIGINT` | Không | Ghi tường minh |
| `team_no` | `INT` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_team_member_1` | `tournament_id`, `team_no` | `team(tournament_id, team_no)` |
| `FK_team_member_2` | `customer_account_id` | `account(account_id)` |

### L-33 · `tournament_matches`

Nguồn MAT · FR-EVENT-001, FR-COURT-001, BR-003, BR-017, BR-026 · K-01, K-24.

**Mục đích và lịch sử** Trận thực, không tạo trận giả cho BYE; sân đọc từ phân bổ chung.

**CHECK** `CK_tournament_matches_match_status`, `CK_tournament_matches_optional_interval`, `CK_tournament_matches_values`. **Khóa và chỉ mục ngoài PK** Dùng PK cho đường truy cập đã xác định.

**PK** `PK_tournament_matches` (`tournament_id`, `match_no`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `match_no` | `INT` | Không | Ghi tường minh |
| `round_no` | `INT` | Không | Ghi tường minh |
| `match_status` | `VARCHAR(32)` | Không | Ghi tường minh |
| `scheduled_start` | `DATETIME2(3)` | Có | Ghi tường minh |
| `scheduled_end` | `DATETIME2(3)` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_tournament_matches_1` | `tournament_id` | `tournament(tournament_id)` |

### L-34 · `match_team`

Nguồn MAT, TEM · FR-EVENT-001, FR-COURT-001, BR-003, BR-017, BR-026, BR-027, BR-047 · K-01, K-24.

**Mục đích và lịch sử** Hai suất logic; trận sẵn sàng có đủ hai đội khác nhau.

**CHECK** `CK_match_team_values`. **Khóa và chỉ mục ngoài PK** `UQ_match_team_11`, `IX_match_team_41`.

**PK** `PK_match_team` (`tournament_id`, `match_no`, `team_slot`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `match_no` | `INT` | Không | Ghi tường minh |
| `team_slot` | `TINYINT` | Không | Ghi tường minh |
| `team_no` | `INT` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_match_team_1` | `tournament_id`, `match_no` | `tournament_matches(tournament_id, match_no)` |
| `FK_match_team_2` | `tournament_id`, `team_no` | `team(tournament_id, team_no)` |

### L-35 · `match_result_revision`

Nguồn RES · FR-EVENT-001, BR-026 · K-01, K-25.

**Mục đích và lịch sử** Đội thắng phải thuộc match_team. Quy cách điểm chi tiết còn mở.

**CHECK** `CK_match_result_revision_values`. **Khóa và chỉ mục ngoài PK** `UX_match_result_revision_23`.

**PK** `PK_match_result_revision` (`tournament_id`, `match_no`, `revision_no`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `match_no` | `INT` | Không | Ghi tường minh |
| `revision_no` | `INT` | Không | Ghi tường minh |
| `winner_team_no` | `INT` | Không | Ghi tường minh |
| `recorded_by_account_id` | `BIGINT` | Không | Ghi tường minh |
| `score_description` | `NVARCHAR(1000)` | Không | Ghi tường minh |
| `recorded_at` | `DATETIME2(3)` | Không | Ghi tường minh |
| `is_current` | `BIT` | Không | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_match_result_revision_1` | `tournament_id`, `match_no` | `tournament_matches(tournament_id, match_no)` |
| `FK_match_result_revision_2` | `tournament_id`, `winner_team_no` | `team(tournament_id, team_no)` |
| `FK_match_result_revision_3` | `recorded_by_account_id` | `account(account_id)` |

### L-36 · `match_progression`

Nguồn ADV · FR-EVENT-001, BR-026 · K-01, K-26.

**Mục đích và lịch sử** Chính xác một nguồn trận hoặc đội BYE, cùng giải, không đường vòng.

**CHECK** `CK_match_progression_source`, `CK_match_progression_values`. **Khóa và chỉ mục ngoài PK** `UX_match_progression_24`.

**PK** `PK_match_progression` (`tournament_id`, `target_match_no`, `target_slot`).

| Cột | Kiểu | NULL | Sinh hoặc mặc định |
| --- | --- | --- | --- |
| `tournament_id` | `BIGINT` | Không | Ghi tường minh |
| `target_match_no` | `INT` | Không | Ghi tường minh |
| `target_slot` | `TINYINT` | Không | Ghi tường minh |
| `source_match_no` | `INT` | Có | Ghi tường minh |
| `bye_team_no` | `INT` | Có | Ghi tường minh |

| FK | Cột nguồn | Đích |
| --- | --- | --- |
| `FK_match_progression_1` | `tournament_id`, `target_match_no` | `tournament_matches(tournament_id, match_no)` |
| `FK_match_progression_2` | `tournament_id`, `source_match_no` | `tournament_matches(tournament_id, match_no)` |
| `FK_match_progression_3` | `tournament_id`, `bye_team_no` | `team(tournament_id, team_no)` |

## Thứ tự tạo

1. `branch`, `court_type`, `service`, `voucher_offer`.
2. `account`, `court`, `operating_hours`, `pricing_rule`, `branch_service_offering`, `coach`.
3. `account_verification`, `maintenance`, `recurring_series`, `coach_availability`, `tournament`.
4. `recurring_slot`, `team`, `tournament_matches`.
5. `recurring_occurrence`, `team_member`, `match_team`, `match_result_revision`, `match_progression`.
6. `booking`.
7. `court_allocation`, `booking_history`, `orders`, `coach_reservation`.
8. `booking_price_block`, `order_item`, `payment_attempt`.
9. `financial_transaction`.
10. `order_collection`, `point_transaction`.
11. `voucher`.
12. `voucher_usage`.
13. Bổ sung `FK_financial_transaction_3` từ `financial_transaction.original_collection_id` đến `order_collection.financial_transaction_id` sau khi UNIQUE đích có hiệu lực. FK ngược đã có thể thêm khi tạo `order_collection`. Bật kiểm dữ liệu hiện có khi thêm constraint. Trình tự ghi nghiệp vụ là receipt, order_collection, rồi refund nếu phát sinh.
14. Tạo các chỉ mục còn lại theo [INDEXES.md](INDEXES.md). Đối chiếu tên và tính tin cậy của ràng buộc trước khi cấu hình ORM và chạy kiểm thử runtime.

Mỗi lớp trên có thể gắn PK, CHECK, DEFAULT và UNIQUE của bảng khi tạo. Chỉ FK hoàn tiền được hoãn. Tham chiếu vòng không cần cascade hoặc tắt ràng buộc khi ghi.
