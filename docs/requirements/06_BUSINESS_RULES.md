# Danh mục quy tắc nghiệp vụ

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Liệt kê các ràng buộc có thể kiểm thử và truy vết.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

| ID | Tên | Quy tắc | Áp dụng | Điều kiện | Kết quả | Ngoại lệ | Nguồn | Trạng thái | FR | AC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BR-001 | Tài khoản và phân quyền | Quyền vận hành của Staff giới hạn trong chi nhánh được phân công. | Khách truy cập, Admin | Khách chưa có phiên, chọn đăng ký hoặc đăng nhập. | Tạo tài khoản Customer khi đăng ký hợp lệ, cấp phiên sau khi xác thực. | Chi tiết chờ OQ-001. | Thiết kế v1.0, mục 1–3 | PROPOSED | FR-AUTH-001 | AC-001 |
| BR-002 | Cấu hình chi nhánh | Giờ hoạt động của chi nhánh giới hạn khung giờ nhận đặt sân. | Admin | Admin mở hồ sơ chi nhánh. | Lưu chi nhánh và giờ hoạt động hợp lệ. | Chi tiết chờ OQ-002. | Thiết kế v1.0, mục 1–3 | PROPOSED | FR-BRANCH-001 | AC-026 |
| BR-003 | Quản lý sân và lịch bảo trì | Lịch bảo trì không được ghi đè lượt giữ sân đã xác nhận. | Admin, Staff theo quyền | Người có quyền chọn sân và khoảng bảo trì. | Ghi khung bảo trì và giảm khả dụng tương ứng. | Chi tiết chờ OQ-002, OQ-003. | Thiết kế v1.0, mục 1–3 | PROPOSED | FR-COURT-001 | AC-021 |
| BR-004 | Tính giá sân | Giá sân phụ thuộc chi nhánh, loại sân, loại ngày và khung giờ. | Customer, Staff | Có yêu cầu hợp lệ cần báo giá. | Cộng tiền theo các mức áp dụng và ghi giá chốt khi giao dịch xác nhận. | Chi tiết chờ OQ-002. | Thiết kế v1.0, mục 1–3 | PROPOSED | FR-PRICE-001 | AC-027 |
| BR-005 | Đặt sân theo loại | Yêu cầu của khách được tiếp nhận theo loại sân và hệ thống chịu trách nhiệm chọn sân vật lý. | Customer, Staff | Khách nhập chi nhánh, loại sân, ngày và khung giờ. | Trả số suất đáp ứng cả khoảng yêu cầu. | Chi tiết chờ OQ-002, OQ-003, OQ-004. | LF-04 | CONFIRMED | FR-BOOK-001 | AC-002, AC-003, AC-004, AC-005, AC-016, AC-017, AC-018, AC-019, AC-020 |
| BR-006 | Đặt sân định kỳ | Khách có thể đề nghị nhiều buổi lặp mà không cần gói hội viên. | Customer, Staff theo quyền | Khách nhập kỳ lặp, các thứ và các khoảng giờ. | Trình bày từng buổi, tổng giá và xung đột trước khi xác nhận. Tạo chuỗi và các buổi theo chính sách đã duyệt. | Chi tiết chờ OQ-005, OQ-006. | LF-02, LF-06 | CONFIRMED | FR-REC-001 | AC-006 |
| BR-007 | Đơn hàng chung | Booking và các khoản mua thuộc cùng giao dịch sử dụng chung mã Order. | Customer, Staff | Có booking hoặc giao dịch dịch vụ độc lập đã được cho phép. | Cấp mã Order và liên kết booking, khoản mua cùng mã. Tính tổng theo giá và giảm giá áp dụng. | Chi tiết chờ OQ-007. | LF-05 | CONFIRMED | FR-ORDER-001 | AC-007 |
| BR-008 | Thuê vợt và mua nước | Dịch vụ không phát sinh nghiệp vụ theo dõi biến động tồn chi nhánh. | Customer, Staff | Khách hoặc Staff chọn loại, số lượng và khoảng thuê. | Ghi khoản thuê vào đơn. Staff ghi giao và trả khi phát sinh. | Chi tiết chờ OQ-007, OQ-008. | LF-01, LF-05 | CONFIRMED | FR-SERVICE-001 | AC-008, AC-009 |
| BR-009 | Đặt HLV theo giờ | Dịch vụ HLV cho phép đặt theo khoảng thời gian tính phí theo giờ. | Customer, Staff theo quyền | Khách chọn giờ, địa điểm và nhu cầu. | Xác nhận HLV phù hợp và ghi khoản dịch vụ vào Order theo chính sách. | Chi tiết chờ OQ-009, OQ-004. | LF-09, LF-05 | CONFIRMED | FR-COACH-001 | AC-010 |
| BR-010 | Tích lũy và theo dõi điểm | Mỗi giao dịch đủ điều kiện phát sinh điểm theo chính sách được duyệt. | Customer, hệ thống | Giao dịch đạt mốc xét điểm đã duyệt. | Ghi điểm và cập nhật số dư một lần. | Chi tiết chờ OQ-010, OQ-011. | LF-03 | CONFIRMED | FR-LOYALTY-001 | AC-011 |
| BR-011 | Đổi điểm và áp dụng voucher | Khách được đổi điểm lấy voucher để áp dụng cho đơn đủ điều kiện. | Customer, Staff theo quyền | Customer chọn phần thưởng. | Trừ điểm và cấp voucher trong cùng thao tác nghiệp vụ. | Chi tiết chờ OQ-010, OQ-011. | LF-03, LF-05 | CONFIRMED | FR-VOUCHER-001 | AC-012, AC-013 |
| BR-012 | Thu tiền và xử lý hoàn tiền | Đơn được thu đủ trong một lần thanh toán thành công. | Customer, Staff | Customer chọn phương thức online đã được duyệt. | Ghi một lần thu đủ thành công và cập nhật trạng thái tiền. | Chi tiết chờ OQ-004, OQ-006, OQ-007, OQ-011, OQ-012. | Thiết kế v1.0, mục 1–3, LF-05 | PROPOSED | FR-PAY-001 | AC-014, AC-015, AC-032 |
| BR-013 | Quản lý giải đấu | Chỉ chủ cơ sở hoặc người quản lý được ủy quyền có thể tổ chức giải. | Chủ cơ sở, quản lý được ủy quyền, Customer | Chủ cơ sở hoặc quản lý được ủy quyền nhập cấu hình giải. | Tạo giải và công bố cửa sổ đăng ký theo cấu hình được duyệt. | Chi tiết chờ OQ-013, OQ-003. | LF-07 | CONFIRMED | FR-EVENT-001 | AC-022, AC-023, AC-024, AC-025 |
| BR-014 | Tra cứu luật chơi pickleball | Người dùng có thể đọc thông tin luật chơi pickleball. | Khách truy cập | Người dùng mở mục luật. | Hiển thị nội dung và nguồn phù hợp. | Chi tiết chờ OQ-014. | LF-08 | CONFIRMED | FR-RULE-001 | AC-028 |
| BR-015 | Báo cáo vận hành và thực thu | Báo cáo thực thu tính giao dịch thu thành công trừ giao dịch hoàn thành công. | Admin | Admin chọn kỳ báo cáo được hỗ trợ. | Tổng hợp lịch và thực thu theo chỉ số được duyệt. | Chi tiết chờ OQ-015. | Thiết kế v1.0, mục 1–3 | PROPOSED | FR-REPORT-001 | AC-029 |
| BR-016 | Khung thời gian | Biên đặt sân nằm ở phút 00 hoặc 30. | Customer, Staff | Khi tạo hoặc đổi lịch | Chặn lệch block | TBD theo OQ-002. | BR04 | PROPOSED | FR-BOOK-001 | AC-034 |
| BR-017 | Chống chồng lịch | Một sân vật lý không có hai khoảng sử dụng giao nhau đã xác nhận. | Customer, Staff | Khi ghi lịch booking, giải hoặc bảo trì | Chặn lịch chồng | TBD theo OQ-003. | BR05 | PROPOSED | FR-BOOK-001 | AC-003, AC-004, AC-021, AC-024 |
| BR-018 | Một buổi | Mỗi Booking đại diện một buổi chơi. | Customer, Staff | Khi chốt đơn đặt sân | Buổi khác tạo Booking khác | TBD theo OQ-004. | BR03 | PROPOSED | FR-BOOK-001 | AC-003, AC-006 |
| BR-019 | Nhiều sân | Các sân trong một Booking dùng cùng chi nhánh và khung giờ. | Customer, Staff | Nếu hỗ trợ đặt nhiều sân | Kiểm tra toàn bộ sân | TBD theo OQ-004. | BR03 | PROPOSED | FR-BOOK-001 | AC-003, AC-004 |
| BR-020 | Thời lượng chơi | Khách bàn giao sân khi kết thúc khoảng đã đặt. | Customer, Staff | Khi hết giờ đặt | Staff xử lý bàn giao | TBD theo OQ-004. | BR04 | PROPOSED | FR-BOOK-001 | AC-019 |
| BR-021 | No-show | Staff có thể giải phóng suất sau 15 phút kể từ giờ bắt đầu nếu khách chưa check-in. | Customer, Staff | Khi đã tới mốc no-show | Chuyển no-show và giải phóng suất | TBD theo OQ-004. | BR16 | PROPOSED | FR-BOOK-001 | AC-020 |
| BR-022 | Walk-in | Staff được tạo Booking cho khách vãng lai tại chi nhánh của mình. | Customer, Staff | Khi tiếp nhận khách tại quầy | Ghi nguồn walk-in | TBD theo OQ-001. | BR14 | PROPOSED | FR-BOOK-001 | AC-005 |
| BR-023 | Đổi lịch nhất quán | Lịch hiện tại còn hiệu lực nếu đổi lịch thất bại. | Customer, Staff | Khi không thể giữ đủ tài nguyên mới | Giữ lịch cũ | TBD theo OQ-004. | BR13 | PROPOSED | FR-BOOK-001 | AC-017 |
| BR-024 | Chủ thể Booking | Customer chỉ đọc Booking và Order thuộc mình. | Customer, Staff | Khi truy cập dữ liệu giao dịch | Từ chối truy cập chéo | TBD theo OQ-001. | BR01 | PROPOSED | FR-BOOK-001 | AC-033 |
| BR-025 | Hai vòng đời | Trạng thái thanh toán độc lập trạng thái buổi chơi. | Customer, Staff | Khi ghi thay đổi trạng thái tiền | Cập nhật trạng thái booking chỉ theo quy tắc chuyển trạng thái | TBD theo OQ-012. | BR15 | PROPOSED | FR-BOOK-001 | AC-035 |
| BR-026 | Đấu loại trực tiếp | Đội thắng tiến vào suất kế tiếp đã xác định. | Chủ cơ sở, quản lý được ủy quyền, Customer | Khi ghi trận hợp lệ | Ghi đúng một lần đi tiếp | TBD theo OQ-013. | BR21 | PROPOSED | FR-EVENT-001 | AC-025 |
| BR-027 | Giải miễn phí | Đăng ký giải bản đầu có số tiền phải thu bằng 0. | Chủ cơ sở, quản lý được ủy quyền, Customer | Khi xác nhận đăng ký | Không tạo nghĩa vụ thanh toán | TBD theo OQ-013. | BR22 | PROPOSED | FR-EVENT-001 | AC-036 |
| BR-028 | Chống trùng HLV | Một HLV chỉ phục vụ một lượt đặt đã xác nhận tại một thời điểm. | Customer, Staff theo quyền | Khi xác nhận hoặc dời lịch HLV | Chặn lịch HLV giao nhau | TBD theo OQ-009. | Đề xuất từ LF-09 | PROPOSED | FR-COACH-001 | AC-010, AC-037 |
| BR-029 | Đổi một lần | Một yêu cầu đổi điểm thành công chỉ cấp voucher một lần. | Customer, Staff theo quyền | Khi nhận lại cùng yêu cầu đổi | Trả kết quả cũ và giữ số dư | TBD theo OQ-010. | LF-03 | CONFIRMED | FR-VOUCHER-001 | AC-012 |
| BR-030 | Giới hạn lượt dùng | Số lượt dùng đã ghi không vượt giới hạn voucher được duyệt. | Customer, Staff theo quyền | Khi áp voucher cho đơn | Chặn vượt lượt | TBD theo OQ-011. | LF-03 | PROPOSED | FR-VOUCHER-001 | AC-013 |
| BR-031 | Chống thu trùng | Một kết quả thu thành công đã ghi không làm tăng số đã thu khi nhận lại. | Customer, Staff | Khi phát lại kết quả thu | Giữ số đã thu | TBD theo OQ-012. | BR25 | PROPOSED | FR-PAY-001 | AC-014, AC-015 |
| BR-032 | Trần hoàn | Tổng tiền hoàn thành công của giao dịch không vượt số đã thu thành công từ giao dịch đó. | Customer, Staff | Khi xét khoản hoàn | Chặn khoản vượt trần | TBD theo OQ-012. | BR25 | PROPOSED | FR-PAY-001 | AC-016 |
| BR-033 | Định danh buổi | Cùng yêu cầu sinh lịch không tạo lại buổi gốc đã có. | Customer, Staff theo quyền | Khi sinh lại hoặc gửi lại yêu cầu | Giữ kết quả, kể cả buổi đã hủy hoặc dời | TBD theo OQ-005. | BR11, đề xuất chuyển sang chuỗi độc lập | PROPOSED | FR-REC-001 | AC-006 |
| BR-034 | Hủy từng buổi | Hủy một buổi chỉ cập nhật các tài nguyên thuộc buổi đó. | Customer, Staff theo quyền | Khi khách yêu cầu hủy một buổi hợp lệ | Giữ các buổi còn lại | TBD theo OQ-005. | LF-06 | PROPOSED | FR-REC-001 | AC-030, AC-031 |

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
