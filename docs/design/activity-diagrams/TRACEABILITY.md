# Ma trận truy vết sơ đồ hoạt động

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Danh mục](README.md) · [Ma trận Use Case](../use-cases/TRACEABILITY.md) · [Quy tắc](../../requirements/06_BUSINESS_RULES.md) · [Workflow](../../requirements/07_BUSINESS_WORKFLOWS.md) · [Acceptance Criteria](../../requirements/09_ACCEPTANCE_CRITERIA.md)

- [Requirements Baseline](../../requirements/01_PROJECT_OVERVIEW.md) · `bc6fce121ca7d657980e228a041c6765d2822568`.
- [Use Case Baseline](../use-cases/README.md) · `39b7b702bb01b02ce136c19ebbb0764434a82f0e`.

Mỗi hàng nối các hành vi liên quan trực tiếp hoặc phụ thuộc của một activity. Mã AC chỉ nêu phạm vi có thể đối chiếu. Tài liệu này không báo kết quả chạy ứng dụng hoặc kiểm thử đồng thời.

| AD | UC | FR | BR | WF | AC | OQ | DEC | Finding liên quan |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [AD-01](diagrams/01-registration-otp.puml) | [UC-001](../use-cases/SPECIFICATIONS.md#uc-001) | FR-AUTH-001 | BR-036 | WF-001 | AC-001 | OQ-001 | DEC-013 | — |
| [AD-02](diagrams/02-booking-allocation.puml) | [UC-008](../use-cases/SPECIFICATIONS.md#uc-008), [UC-009](../use-cases/SPECIFICATIONS.md#uc-009) | FR-BOOK-001, FR-BOOK-002, FR-PRICE-001, FR-ORDER-001 | BR-002, BR-004, BR-005, BR-007, BR-016, BR-017, BR-019, BR-037, BR-038, BR-045 | WF-002, WF-003, WF-004, WF-007, WF-014, WF-027 | AC-002, AC-003, AC-004, AC-027, AC-038, AC-049, AC-054 | OQ-002, OQ-003, OQ-004, OQ-007, OQ-012 | DEC-014, DEC-015, DEC-016, DEC-019, DEC-024 | FIND-REQ-004, FIND-REQ-012, FIND-REQ-017 |
| [AD-03](diagrams/03-recurring-booking.puml) | [UC-010](../use-cases/SPECIFICATIONS.md#uc-010), [UC-012](../use-cases/SPECIFICATIONS.md#uc-012), [UC-013](../use-cases/SPECIFICATIONS.md#uc-013) | FR-REC-001, FR-BOOK-001, FR-ORDER-001 | BR-006, BR-007, BR-018, BR-019, BR-033, BR-034, BR-038, BR-040 | WF-006, WF-016, WF-017 | AC-006, AC-030, AC-031, AC-049 | OQ-003, OQ-004, OQ-005, OQ-006 | DEC-015, DEC-016, DEC-017, DEC-018 | FIND-REQ-017 |
| [AD-04](diagrams/04-payment.puml) | [UC-025](../use-cases/SPECIFICATIONS.md#uc-025), [UC-026](../use-cases/SPECIFICATIONS.md#uc-026) | FR-PAY-001, FR-BOOK-001, FR-ORDER-001, FR-VOUCHER-001 | BR-012, BR-025, BR-030, BR-031, BR-039, BR-045 | WF-013, WF-014, WF-015, WF-018 | AC-014, AC-015, AC-032, AC-035, AC-040, AC-054 | OQ-006, OQ-007, OQ-008, OQ-011, OQ-012 | DEC-018, DEC-019, DEC-020, DEC-023, DEC-024 | FIND-REQ-012, FIND-REQ-015 |
| [AD-05](diagrams/05-court-operations.puml) | [UC-011](../use-cases/SPECIFICATIONS.md#uc-011), [UC-014](../use-cases/SPECIFICATIONS.md#uc-014), [UC-015](../use-cases/SPECIFICATIONS.md#uc-015), [UC-016](../use-cases/SPECIFICATIONS.md#uc-016) | FR-AUTH-001, FR-BOOK-001, FR-PAY-001, FR-PAY-002 | BR-001, BR-020, BR-021, BR-022, BR-025, BR-039, BR-046 | WF-005, WF-018, WF-019, WF-020 | AC-005, AC-018, AC-019, AC-020, AC-040, AC-041, AC-042 | OQ-001, OQ-004, OQ-012 | DEC-013, DEC-016, DEC-024 | FIND-REQ-004, FIND-REQ-012, FIND-REQ-014 |
| [AD-06](diagrams/06-cancel-reschedule.puml) | [UC-012](../use-cases/SPECIFICATIONS.md#uc-012), [UC-013](../use-cases/SPECIFICATIONS.md#uc-013), [UC-028](../use-cases/SPECIFICATIONS.md#uc-028) | FR-BOOK-001, FR-REC-001, FR-COACH-001, FR-PAY-002 | BR-023, BR-028, BR-032, BR-034, BR-038, BR-042, BR-046 | WF-016, WF-017, WF-030 | AC-016, AC-017, AC-030, AC-031, AC-039, AC-043, AC-056 | OQ-003, OQ-004, OQ-005, OQ-006, OQ-009, OQ-012 | DEC-015, DEC-016, DEC-017, DEC-018, DEC-021, DEC-024 | FIND-REQ-004, FIND-REQ-012, FIND-REQ-014, FIND-REQ-017 |
| [AD-07](diagrams/07-order-services.puml) | [UC-019](../use-cases/SPECIFICATIONS.md#uc-019), [UC-021](../use-cases/SPECIFICATIONS.md#uc-021), [UC-022](../use-cases/SPECIFICATIONS.md#uc-022) | FR-ORDER-001, FR-SERVICE-001, FR-PAY-001, FR-LOYALTY-001 | BR-007, BR-008, BR-010, BR-040, BR-041, BR-043 | WF-007, WF-008, WF-009, WF-011, WF-015 | AC-007, AC-008, AC-009, AC-011, AC-050 | OQ-007, OQ-008, OQ-010, OQ-012 | DEC-019, DEC-020, DEC-022, DEC-024 | UC-R-001, FIND-REQ-014 |
| [AD-08](diagrams/08-court-coach.puml) | [UC-009](../use-cases/SPECIFICATIONS.md#uc-009), [UC-024](../use-cases/SPECIFICATIONS.md#uc-024) | FR-COACH-001, FR-BOOK-001, FR-ORDER-001 | BR-005, BR-007, BR-009, BR-017, BR-028, BR-038, BR-042 | WF-003, WF-004, WF-010 | AC-010, AC-037, AC-047, AC-049, AC-051 | OQ-003, OQ-004, OQ-007, OQ-009, OQ-012 | DEC-015, DEC-016, DEC-019, DEC-021, DEC-024 | FIND-REQ-004, FIND-REQ-017 |
| [AD-09](diagrams/09-loyalty-voucher.puml) | [UC-021](../use-cases/SPECIFICATIONS.md#uc-021), [UC-022](../use-cases/SPECIFICATIONS.md#uc-022), [UC-025](../use-cases/SPECIFICATIONS.md#uc-025), [UC-028](../use-cases/SPECIFICATIONS.md#uc-028), [UC-029](../use-cases/SPECIFICATIONS.md#uc-029), [UC-030](../use-cases/SPECIFICATIONS.md#uc-030), [UC-031](../use-cases/SPECIFICATIONS.md#uc-031) | FR-LOYALTY-001, FR-VOUCHER-001, FR-ORDER-001, FR-PAY-001, FR-PAY-002 | BR-010, BR-011, BR-029, BR-030, BR-035, BR-043, BR-044, BR-045 | WF-008, WF-009, WF-011, WF-012, WF-013, WF-014, WF-030 | AC-011, AC-012, AC-013, AC-052, AC-053, AC-054 | OQ-007, OQ-008, OQ-010, OQ-011, OQ-012 | DEC-019, DEC-020, DEC-022, DEC-023, DEC-024 | UC-R-001, FIND-REQ-015 |
| [AD-10](diagrams/10-refund-reconciliation.puml) | [UC-025](../use-cases/SPECIFICATIONS.md#uc-025), [UC-027](../use-cases/SPECIFICATIONS.md#uc-027), [UC-028](../use-cases/SPECIFICATIONS.md#uc-028), [UC-031](../use-cases/SPECIFICATIONS.md#uc-031) | FR-PAY-001, FR-PAY-002, FR-BOOK-001, FR-VOUCHER-001, FR-LOYALTY-001 | BR-012, BR-030, BR-031, BR-032, BR-043, BR-044, BR-045, BR-046 | WF-011, WF-013, WF-014, WF-016, WF-030 | AC-014, AC-016, AC-043, AC-044, AC-052, AC-053, AC-054, AC-055, AC-058 | OQ-004, OQ-010, OQ-011, OQ-012 | DEC-016, DEC-022, DEC-023, DEC-024 | FIND-REQ-004, FIND-REQ-012, FIND-REQ-014, FIND-REQ-015 |
| [AD-11](diagrams/11-tournament.puml) | [UC-032](../use-cases/SPECIFICATIONS.md#uc-032), [UC-033](../use-cases/SPECIFICATIONS.md#uc-033), [UC-034](../use-cases/SPECIFICATIONS.md#uc-034), [UC-035](../use-cases/SPECIFICATIONS.md#uc-035) | FR-EVENT-001, FR-COURT-001 | BR-001, BR-003, BR-013, BR-017, BR-026, BR-027, BR-047 | WF-022, WF-023, WF-024, WF-025 | AC-021, AC-022, AC-023, AC-024, AC-025, AC-036 | OQ-003, OQ-013 | DEC-015, DEC-025 | FIND-REQ-017 |

## Nhánh chưa chốt

| Điểm cần làm rõ | Sơ đồ | Ranh giới mô hình |
| --- | --- | --- |
| OTP, giới hạn thử/gửi và thu hồi phiên · OQ-001 | AD-01 | Ghi xác minh email khi có OTP hợp lệ. Tham số bảo mật và vòng đời phiên thuộc phần thiết kế phụ thuộc. |
| Thống nhất phạm vi online hold trong kiểm lịch chung · FIND-REQ-017 | AD-02, AD-03, AD-08, AD-11 | Đối chiếu online hold còn hiệu lực khi xét xung đột. Các module còn phải xác minh áp dụng đồng nhất và xử lý thời điểm tranh suất. |
| Giới hạn kỳ lặp, cửa sổ đặt trước và online từng buổi · OQ-005/006 | AD-03 | Kiểm lại buổi đã chọn. Cách phối hợp hai giới hạn và xác nhận online từng buổi còn mở. |
| Tiền muộn và voucher đã trả giữ · OQ-011/012, FIND-REQ-012/015 | AD-04, AD-09, AD-10 | Giải phóng giữ hết hạn. Đối soát tiền muộn và giữ Booking hết hiệu lực. Việc xử lý tiền/voucher tiếp theo phải có quyết định. |
| Vòng đời Booking/Order và giá khác trong cửa sổ không hoàn · OQ-004/007/012, FIND-REQ-004/012/014 | AD-05, AD-06, AD-07, AD-10 | Ghi kết quả Booking và xét hoàn riêng. Giữ lịch cũ khi chưa có cách đổi hợp lệ. Trạng thái kết thúc Order chưa suy ra từ hủy, no-show hay sự cố dịch vụ. |
| Khả dụng dịch vụ trước thu online · OQ-008 | AD-07 | Chỉ chuyển thu khoản được xác nhận khả dụng. Phối hợp khi còn khoản chờ xác nhận phải làm rõ. |
| Dời riêng lịch HLV · OQ-009 | AD-08 | Kiểm tài nguyên theo yêu cầu. Ngoại lệ khi dời riêng trong Booking vẫn mở. |
| Cộng điểm trên Order dịch vụ độc lập · UC-R-001, OQ-010 | AD-07, AD-09 | Đủ thu và đủ hoàn tất phục vụ thì xét một lần, gồm Order độc lập đủ điều kiện. Finding vẫn mở; nhóm Order/Service/Loyalty xác minh trước triển khai. |
| Điểm đã tiêu, voucher tại sân, hoàn một phần · OQ-010/011 | AD-09, AD-10 | Giữ phần đủ điều kiện đã duyệt. Chưa tự chọn xử lý điểm âm, voucher của Order tại sân chưa thu hoặc phân bổ giảm giá hoàn một phần. |
| Định danh, rút đội và định dạng điểm · OQ-013 | AD-11 | Kiểm điều kiện hai người, giới hạn đội và trùng người. Đã xác nhận kết thúc xét duyệt, vẫn có thể có vòng đời đăng ký tiếp theo. |

UC-R-002 (ca kiểm thử gán chi nhánh Staff) và các finding về độ phủ truy vết/ưu tiên không thay đổi ở Mission 03. [Backlog baseline](../../reviews/PHASE_01_REVIEW.md)

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Ghi liên kết ban đầu cho Mission 03.
