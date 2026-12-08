# Ma trận truy vết

- **Phiên bản** 0.3
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Truy từ nguồn tới điều kiện nghiệm thu và các phần còn mở.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## Theo phản hồi được chuyển giao

Cột hành vi giới hạn quan hệ với từng LF. Thiết kế ứng viên ở bảng quy tắc và các OQ giữ nguyên trạng thái. Khi một LF bao gồm nhiều hành vi, tiêu chí có thể kiểm riêng các phần khác nhau.

| Nguồn và hành vi | FR | BR | WF | AC | OQ |
| --- | --- | --- | --- | --- | --- |
| LF-01 · Loại biến động kho khỏi thuê vợt và bán nước | FR-SERVICE-001 | BR-008 | WF-008, WF-009 | AC-008, AC-009 | OQ-008 |
| LF-02 · Tiếp nhận đặt lặp độc lập gói tháng | FR-REC-001 | BR-006 | WF-006 | AC-006 | OQ-005, OQ-006 |
| LF-03 · Tích điểm, đổi điểm và kiểm điều kiện voucher | FR-LOYALTY-001, FR-VOUCHER-001 | BR-010, BR-011, BR-029, BR-030, BR-035 | WF-011, WF-012, WF-013 | AC-011, AC-012, AC-013 | OQ-010, OQ-011 |
| LF-04 · Tìm và xác nhận theo loại, để hệ thống phân sân | FR-BOOK-001, FR-BOOK-002 | BR-005 | WF-002, WF-004, WF-003 | AC-002, AC-004, AC-038 | OQ-003, OQ-004 |
| LF-05 · Ghi Booking và khoản mua chung mã Order | FR-ORDER-001, FR-BOOK-001 | BR-007 | WF-007, WF-003 | AC-007, AC-038 | OQ-006, OQ-007 |
| LF-06 · Tạo chuỗi và xử lý hủy buổi/chuỗi theo chính sách còn mở | FR-REC-001 | BR-006, BR-033, BR-034 | WF-006, WF-016 | AC-006, AC-030, AC-031 | OQ-005, OQ-006 |
| LF-07 · Quyền tổ chức giải và quyền nộp đăng ký | FR-EVENT-001 | BR-013 | WF-022, WF-023 | AC-022, AC-023 | OQ-013 |
| LF-08 · Tra cứu luật chơi | FR-RULE-001 | BR-014 | WF-028 | AC-028 | OQ-014 |
| LF-09 · Tạo lượt HLV và ghi căn cứ tính theo giờ | FR-COACH-001 | BR-009 | WF-010 | AC-047 | OQ-007, OQ-009 |

## Truy vết theo tình huống

**TRỰC TIẾP** là phần hành vi được kiểm trong Given–When–Then. **MỘT PHẦN** là FR/BR rộng hơn tình huống đang xét. **PHỤ THUỘC** là luồng, quyết định hoặc điều kiện cần áp dụng, không phải bằng chứng hành vi đã được kiểm. Dấu — nghĩa là không có BR riêng trong tình huống đó.

| AC | FR được kiểm toàn phần hoặc một phần | BR kiểm trực tiếp phần hành vi liên quan | WF làm ngữ cảnh | OQ phụ thuộc | Giới hạn |
| --- | --- | --- | --- | --- | --- |
| AC-001 | FR-AUTH-001 | BR-036 | WF-001 | OQ-001 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-002 | FR-BOOK-002 | BR-002 | WF-002 | OQ-002, OQ-003 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-003 | FR-BOOK-001 | BR-017, BR-038 | WF-003 | OQ-003, OQ-004 | Một sân cuối kiểm tranh suất. Giữ nhiều sân kiểm thêm AC-049. |
| AC-004 | FR-BOOK-001 | BR-005, BR-017 | WF-004 | OQ-003 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-005 | FR-BOOK-001 | BR-001, BR-022 | WF-005 | OQ-001 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-006 | FR-REC-001 | BR-006, BR-033 | WF-006 | OQ-005, OQ-006 | Kiểm nhánh loại/thay và sinh lại; cách online nhiều buổi là phụ thuộc OQ-006. |
| AC-007 | FR-ORDER-001 | BR-007 | WF-007 | OQ-007 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-008 | FR-SERVICE-001 | BR-008, BR-041 | WF-008 | OQ-007, OQ-008 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-009 | FR-SERVICE-001 | BR-008, BR-041 | WF-009 | OQ-007, OQ-008 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-010 | FR-COACH-001 | BR-028 | WF-010 | OQ-009 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-011 | FR-LOYALTY-001 | BR-010, BR-043 | WF-011 | OQ-010 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-012 | FR-VOUCHER-001 | BR-011, BR-029 | WF-012 | OQ-010 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-013 | FR-VOUCHER-001 | BR-030, BR-035 | WF-013 | OQ-011 | Kiểm điều kiện và tranh voucher; hoàn đủ kiểm riêng AC-053. |
| AC-014 | FR-PAY-001 | BR-012, BR-031, BR-045 | WF-014 | OQ-012 | Giữ hợp lệ và chống thu lặp; tiền đến muộn là nhánh AC-054. |
| AC-015 | FR-PAY-001 | BR-012, BR-031 | WF-015 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-016 | FR-BOOK-001 | BR-046 | WF-016 | OQ-004, OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-017 | FR-BOOK-001 | BR-023 | WF-017 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-018 | FR-BOOK-001 | BR-039 | WF-018 | OQ-003, OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-019 | FR-BOOK-001 | — | WF-019 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-020 | FR-BOOK-001 | BR-021 | WF-020 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-021 | FR-COURT-001 | BR-003, BR-017 | WF-021 | OQ-003 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-022 | FR-EVENT-001 | BR-013 | WF-022 | OQ-013 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-023 | FR-EVENT-001 | BR-047 | WF-023 | OQ-013 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-024 | FR-EVENT-001 | BR-003, BR-017, BR-026 | WF-024 | OQ-003, OQ-013 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-025 | FR-EVENT-001 | BR-026 | WF-025 | OQ-013 | Kiểm kết quả và bảo vệ trận sau; minh chứng xếp BYE ở AC-024. |
| AC-026 | FR-BRANCH-001 | BR-037 | WF-026 | OQ-002 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-027 | FR-PRICE-001 | BR-004, BR-037 | WF-027 | OQ-002 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-028 | FR-RULE-001 | BR-014 | WF-028 | OQ-014 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-029 | FR-REPORT-001 | BR-015 | WF-029 | OQ-015 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-030 | FR-REC-001 | BR-034 | WF-006, WF-016 | OQ-005 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-031 | FR-REC-001 | BR-033, BR-034 | WF-006, WF-016 | OQ-005 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-032 | FR-PAY-001 | BR-012 | WF-014, WF-015 | — | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-033 | FR-AUTH-001, FR-BOOK-001, FR-ORDER-001 | BR-024 | WF-001 | OQ-001 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-034 | FR-BOOK-001 | BR-016 | WF-003 | OQ-002 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-035 | FR-PAY-001 | BR-025 | WF-014, WF-016 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-036 | FR-EVENT-001 | BR-027 | WF-023 | OQ-013 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-037 | FR-COACH-001 | BR-028 | WF-010 | OQ-009 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-038 | FR-BOOK-001 | BR-005 | WF-003 | OQ-002, OQ-003, OQ-004, OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-039 | FR-BOOK-001 | BR-023 | WF-017 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-040 | FR-BOOK-001 | BR-025, BR-039 | WF-018 | OQ-003, OQ-004, OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-041 | FR-BOOK-001 | BR-020 | WF-019 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-042 | FR-AUTH-001, FR-BOOK-001 | BR-001 | WF-005, WF-018 | OQ-001 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-043 | FR-PAY-002 | BR-032 | WF-030 | OQ-011, OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-044 | FR-PAY-002 | BR-032 | WF-030 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-045 | FR-BRANCH-001, FR-BOOK-001 | BR-002 | WF-003, WF-026 | OQ-002 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-046 | FR-BOOK-001 | BR-018, BR-019 | WF-003 | OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-047 | FR-COACH-001, FR-ORDER-001 | BR-009 | WF-010 | OQ-007, OQ-009 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-048 | FR-BOOK-001, FR-COURT-001 | — | WF-004, WF-021 | OQ-003, OQ-004 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-049 | FR-BOOK-001 | BR-038 | WF-003, WF-004 | OQ-003 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-050 | FR-ORDER-001, FR-SERVICE-001 | BR-040 | WF-007, WF-008, WF-009 | OQ-007, OQ-008 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-051 | FR-BOOK-001, FR-COACH-001 | BR-042 | WF-003, WF-010 | OQ-009 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-052 | FR-LOYALTY-001, FR-PAY-002 | BR-043 | WF-011, WF-030 | OQ-010 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-053 | FR-VOUCHER-001, FR-PAY-002 | BR-044 | WF-013, WF-030 | OQ-011 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-054 | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 | BR-030, BR-045 | WF-014, WF-004, WF-013 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-055 | FR-PAY-002, FR-COACH-001 | BR-046 | WF-030, WF-010 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |
| AC-056 | FR-BOOK-001, FR-PAY-002 | BR-023 | WF-017, WF-030 | OQ-004, OQ-012 | Kiểm đường đi khác giá. Số hoàn trong cửa sổ không hoàn còn mở. |
| AC-057 | FR-AUTH-001, FR-BOOK-001 | — | WF-001 | OQ-001 | Kiểm hành vi đăng nhập. Xử lý Booking tương lai là phụ thuộc, chưa có kết quả nghiệp vụ duyệt. |
| AC-058 | FR-PAY-002 | BR-032 | WF-030 | OQ-012 | Đối chiếu phần được mô tả trong Given–When–Then. |

## Ánh xạ sau sửa

| Mã trước | Mã sau | Phạm vi |
| --- | --- | --- |
| FR-BOOK-001 | FR-BOOK-001, FR-BOOK-002 | Giữ tạo Booking và vận hành tại FR-BOOK-001. Chuyển tra cứu sang FR-BOOK-002, WF-002 và AC-002 giữ mã. |
| FR-PAY-001 | FR-PAY-001, FR-PAY-002 | Giữ thu tại FR-PAY-001. Chuyển xét hoàn sang FR-PAY-002 và WF-030. WF-016 và AC-016 tiếp tục mô tả hủy và bàn giao xét hoàn. |
| BR-011 | BR-011, BR-035 | Giữ đổi điểm tại BR-011 và AC-012. Chuyển điều kiện áp dụng voucher sang BR-035 và AC-013. |
| BR-020, AC-019 | BR-020, AC-019, AC-041 | Giữ AC-019 cho check-out sai trạng thái. BR-020 được kiểm trực tiếp qua AC-041. |
| BR-001, AC-001 | BR-001, AC-001, AC-042 | Giữ AC-001 cho đăng ký và đăng nhập. BR-001 được kiểm trực tiếp qua AC-042. |

## Quyết định chính và phạm vi liên kết

Các DEC dưới đây là nguồn chính sách. Quan hệ DEC–FR có thể bao phủ một phần FR. Dùng bảng theo AC và bảng kiểm chéo trong [báo cáo review](../reviews/PHASE_01_REVIEW.md) để xác định hành vi cụ thể.

| Nguồn phê duyệt | OQ | FR liên quan | Phạm vi |
| --- | --- | --- | --- |
| DEC-013 | OQ-001 | FR-AUTH-001, FR-BOOK-001 | Tài khoản và quyền |
| DEC-014 | OQ-002 | FR-BRANCH-001, FR-PRICE-001, FR-BOOK-001, FR-BOOK-002 | Giờ và giá |
| DEC-015 | OQ-003 | FR-BOOK-001, FR-BOOK-002, FR-COURT-001, FR-EVENT-001 | Phân sân |
| DEC-016 | OQ-004 | FR-BOOK-001, FR-COACH-001, FR-PAY-001, FR-PAY-002 | Vòng đời Booking |
| DEC-017 | OQ-005 | FR-REC-001, FR-BOOK-001 | Chuỗi định kỳ |
| DEC-018 | OQ-006 | FR-REC-001, FR-PRICE-001, FR-ORDER-001, FR-PAY-001, FR-LOYALTY-001, FR-VOUCHER-001 | Thu cho chuỗi |
| DEC-019 | OQ-007 | FR-ORDER-001, FR-SERVICE-001, FR-PAY-001, FR-PAY-002 | Order và chứng từ |
| DEC-020 | OQ-008 | FR-SERVICE-001, FR-ORDER-001, FR-PAY-001 | Khả dụng dịch vụ |
| DEC-021 | OQ-009 | FR-COACH-001, FR-BOOK-001, FR-ORDER-001 | Thuê HLV |
| DEC-022 | OQ-010 | FR-LOYALTY-001, FR-PAY-002 | Điểm |
| DEC-023 | OQ-011 | FR-VOUCHER-001, FR-ORDER-001, FR-PAY-001, FR-PAY-002 | Voucher |
| DEC-024 | OQ-012 | FR-PAY-001, FR-PAY-002, FR-BOOK-001, FR-ORDER-001 | Thu và hoàn |
| DEC-025 | OQ-013 | FR-EVENT-001, FR-COURT-001 | Giải đấu |
| DEC-026 | OQ-014 | FR-RULE-001 | Luật chơi |
| DEC-027 | OQ-015 | FR-REPORT-001 | Báo cáo |

Mã mới BR-036 đến BR-047 và AC-048 đến AC-058 bổ sung hành vi được chốt ở Mission 01.2B. FR, WF và mã lịch sử giữ nguyên.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
