# Yêu cầu chức năng

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Đặc tả chức năng, dữ liệu nghiệp vụ và điều kiện nghiệm thu.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## FR-AUTH-001 · Tài khoản và phân quyền

- **Mô tả** Quyền vận hành của Staff giới hạn trong chi nhánh được phân công.
- **Tác nhân chính** Khách truy cập, Admin.
- **Tiền điều kiện và kích hoạt** Khách chưa có phiên, chọn đăng ký hoặc đăng nhập. Kiểm tra dữ liệu bắt buộc, trùng định danh và thông tin xác thực.
- **Hành vi kỳ vọng** Tạo tài khoản Customer khi đăng ký hợp lệ, cấp phiên sau khi xác thực.
- **Luồng thay thế** Khách có tài khoản dùng luồng đăng nhập.
- **Ngoại lệ** Thông tin sai hoặc tài khoản không đủ điều kiện thì từ chối cấp phiên.
- **Hậu điều kiện và dữ liệu** Tạo hồ sơ khi đăng ký, cập nhật phiên khi đăng nhập. Kết thúc khi tài khoản hoặc phiên được xác nhận. Dữ liệu nghiệp vụ cần theo dõi gồm tài khoản, vai trò, chi nhánh được phân công.
- **Quy tắc** BR-001, BR-024.
- **Luồng chi tiết** WF-001.
- **Tiêu chí chấp nhận** AC-001, AC-033.
- **Nguồn** Thiết kế v1.0, mục 1–3.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-001 có trạng thái NEEDS_CLARIFICATION.

## FR-BRANCH-001 · Cấu hình chi nhánh

- **Mô tả** Giờ hoạt động của chi nhánh giới hạn khung giờ nhận đặt sân.
- **Tác nhân chính** Admin.
- **Tiền điều kiện và kích hoạt** Admin mở hồ sơ chi nhánh. Kiểm tra dữ liệu bắt buộc và ảnh hưởng đến lịch đã xác nhận.
- **Hành vi kỳ vọng** Lưu chi nhánh và giờ hoạt động hợp lệ.
- **Luồng thay thế** Giữ giờ hiện tại khi đổi giờ ảnh hưởng lịch đã đặt, chờ xử lý.
- **Ngoại lệ** Từ chối giờ không hợp lệ hoặc truy cập thiếu quyền.
- **Hậu điều kiện và dữ liệu** Ghi cấu hình và hiệu lực. Kết thúc khi công bố hoặc lưu nháp. Dữ liệu nghiệp vụ cần theo dõi gồm chi nhánh, giờ hoạt động, trạng thái.
- **Quy tắc** BR-002.
- **Luồng chi tiết** WF-026.
- **Tiêu chí chấp nhận** AC-026.
- **Nguồn** Thiết kế v1.0, mục 1–3.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-002 có trạng thái NEEDS_CLARIFICATION.

## FR-COURT-001 · Quản lý sân và lịch bảo trì

- **Mô tả** Lịch bảo trì không được ghi đè lượt giữ sân đã xác nhận.
- **Tác nhân chính** Admin, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Người có quyền chọn sân và khoảng bảo trì. Kiểm tra lịch đặt sân, lịch giải và trạng thái sân.
- **Hành vi kỳ vọng** Ghi khung bảo trì và giảm khả dụng tương ứng.
- **Luồng thay thế** Nếu sân hỏng đột xuất, đánh dấu không thể phục vụ và xử lý các lượt bị ảnh hưởng theo quyết định.
- **Ngoại lệ** Trùng lịch đã xác nhận thì từ chối ghi bảo trì thường lệ.
- **Hậu điều kiện và dữ liệu** Ghi thời gian, trạng thái và lịch sử sự cố nếu có. Kết thúc khi cập nhật lịch hoặc chuyển điều phối. Dữ liệu nghiệp vụ cần theo dõi gồm sân vật lý, loại sân, trạng thái, lịch bảo trì.
- **Quy tắc** BR-003.
- **Luồng chi tiết** WF-021.
- **Tiêu chí chấp nhận** AC-021.
- **Nguồn** Thiết kế v1.0, mục 1–3.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-002, OQ-003 có trạng thái NEEDS_CLARIFICATION.

## FR-PRICE-001 · Tính giá sân

- **Mô tả** Giá sân phụ thuộc chi nhánh, loại sân, loại ngày và khung giờ.
- **Tác nhân chính** Customer, Staff.
- **Tiền điều kiện và kích hoạt** Có yêu cầu hợp lệ cần báo giá. Tra cấu hình hiệu lực cho từng phần khung chơi theo chính sách duyệt.
- **Hành vi kỳ vọng** Cộng tiền theo các mức áp dụng và ghi giá chốt khi giao dịch xác nhận.
- **Luồng thay thế** Tính lại báo giá khi khách đổi thời gian.
- **Ngoại lệ** Thiếu hoặc trùng cấu hình thì không tự đặt giá.
- **Hậu điều kiện và dữ liệu** Trả báo giá, lưu lịch sử giá khi chốt. Kết thúc khi trả giá hoặc báo thiếu cấu hình. Dữ liệu nghiệp vụ cần theo dõi gồm biểu giá hiệu lực và giá đã chốt theo từng khoản.
- **Quy tắc** BR-004.
- **Luồng chi tiết** WF-027.
- **Tiêu chí chấp nhận** AC-027.
- **Nguồn** Thiết kế v1.0, mục 1–3.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-002 có trạng thái NEEDS_CLARIFICATION.

## FR-BOOK-001 · Đặt sân theo loại

- **Mô tả** Yêu cầu của khách được tiếp nhận theo loại sân và hệ thống chịu trách nhiệm chọn sân vật lý.
- **Tác nhân chính** Customer, Staff.
- **Tiền điều kiện và kích hoạt** Khách nhập chi nhánh, loại sân, ngày và khung giờ. Kiểm tra giờ hoạt động, lịch chiếm sân, số lượng theo chính sách.
- **Hành vi kỳ vọng** Trả số suất đáp ứng cả khoảng yêu cầu.
- **Luồng thay thế** Khách đổi loại hoặc giờ rồi tìm lại.
- **Ngoại lệ** Thiếu cấu hình hoặc giờ sai thì nêu lỗi. Kết quả tìm không giữ chỗ.
- **Hậu điều kiện và dữ liệu** Không ghi lịch. Kết thúc khi trả kết quả tìm. Dữ liệu nghiệp vụ cần theo dõi gồm chi nhánh, loại sân, khung giờ, số lượng, lịch phân sân và trạng thái.
- **Quy tắc** BR-005, BR-016, BR-017, BR-018, BR-019, BR-020, BR-021, BR-022, BR-023, BR-024, BR-025.
- **Luồng chi tiết** WF-002, WF-003, WF-004, WF-005, WF-016, WF-017, WF-018, WF-019, WF-020.
- **Tiêu chí chấp nhận** AC-002, AC-003, AC-004, AC-005, AC-016, AC-017, AC-018, AC-019, AC-020, AC-034.
- **Nguồn** LF-04.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-002, OQ-003, OQ-004 có trạng thái NEEDS_CLARIFICATION.

## FR-REC-001 · Đặt sân định kỳ

- **Mô tả** Khách có thể đề nghị nhiều buổi lặp mà không cần gói hội viên.
- **Tác nhân chính** Customer, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Khách nhập kỳ lặp, các thứ và các khoảng giờ. Sinh các ngày thực tế trong kỳ, đối chiếu lịch, giá và yêu cầu lặp.
- **Hành vi kỳ vọng** Trình bày từng buổi, tổng giá và xung đột trước khi xác nhận. Tạo chuỗi và các buổi theo chính sách đã duyệt.
- **Luồng thay thế** Đề xuất sân cùng loại hoặc giờ khác. Nếu được duyệt cho xác nhận một phần, khách xác nhận lại danh sách.
- **Ngoại lệ** Thiếu chính sách thu tiền hoặc xử lý xung đột thì dừng xác nhận. Gửi lại cùng yêu cầu không sinh lại buổi đã xử lý.
- **Hậu điều kiện và dữ liệu** Ghi mẫu lặp, buổi gốc, lịch và giá từng buổi. Kết thúc khi trả kết quả từng buổi. Dữ liệu nghiệp vụ cần theo dõi gồm mẫu lặp, định danh buổi gốc, lịch từng buổi, giá và lịch sử thay đổi.
- **Quy tắc** BR-006, BR-033, BR-034.
- **Luồng chi tiết** WF-006.
- **Tiêu chí chấp nhận** AC-006, AC-030, AC-031.
- **Nguồn** LF-02, LF-06.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-005, OQ-006 có trạng thái NEEDS_CLARIFICATION.

## FR-ORDER-001 · Đơn hàng chung

- **Mô tả** Booking và các khoản mua thuộc cùng giao dịch sử dụng chung mã Order.
- **Tác nhân chính** Customer, Staff.
- **Tiền điều kiện và kích hoạt** Có booking hoặc giao dịch dịch vụ độc lập đã được cho phép. Kiểm tra chủ thể, chi nhánh, khoản mua, voucher và giá.
- **Hành vi kỳ vọng** Cấp mã Order và liên kết booking, khoản mua cùng mã. Tính tổng theo giá và giảm giá áp dụng.
- **Luồng thay thế** Thêm khoản mua vào đơn tại trạng thái được phép.
- **Ngoại lệ** Từ chối thay đổi trái trạng thái hoặc chưa có chính sách điều chỉnh đơn đã thu.
- **Hậu điều kiện và dữ liệu** Ghi các khoản, giảm giá, tổng và trạng thái. Chứng từ nếu phát hành phản ánh giao dịch theo chính sách. Dữ liệu nghiệp vụ cần theo dõi gồm mã đơn, booking liên kết, khoản mua, giảm giá, tổng tiền và trạng thái.
- **Quy tắc** BR-007.
- **Luồng chi tiết** WF-007.
- **Tiêu chí chấp nhận** AC-007.
- **Nguồn** LF-05.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-007 có trạng thái NEEDS_CLARIFICATION.

## FR-SERVICE-001 · Thuê vợt và mua nước

- **Mô tả** Dịch vụ không phát sinh nghiệp vụ theo dõi biến động tồn chi nhánh.
- **Tác nhân chính** Customer, Staff.
- **Tiền điều kiện và kích hoạt** Khách hoặc Staff chọn loại, số lượng và khoảng thuê. Kiểm tra mục đang phục vụ, giá và khả dụng nếu quy tắc số lượng được duyệt.
- **Hành vi kỳ vọng** Ghi khoản thuê vào đơn. Staff ghi giao và trả khi phát sinh.
- **Luồng thay thế** Thay số lượng hoặc loại trước khi xác nhận.
- **Ngoại lệ** Từ chối số lượng không hợp lệ hoặc vượt khả dụng đã cấu hình.
- **Hậu điều kiện và dữ liệu** Ghi khoản thuê, giờ và trạng thái giao/trả. Kết thúc khi ghi trả hoặc chuyển ngoại lệ. Dữ liệu nghiệp vụ cần theo dõi gồm danh mục, số lượng đặt, giá ghi nhận và trạng thái giao/trả nếu áp dụng.
- **Quy tắc** BR-008.
- **Luồng chi tiết** WF-008, WF-009.
- **Tiêu chí chấp nhận** AC-008, AC-009.
- **Nguồn** LF-01, LF-05.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-007, OQ-008 có trạng thái NEEDS_CLARIFICATION.

## FR-COACH-001 · Đặt HLV theo giờ

- **Mô tả** Dịch vụ HLV cho phép đặt theo khoảng thời gian tính phí theo giờ.
- **Tác nhân chính** Customer, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Khách chọn giờ, địa điểm và nhu cầu. Kiểm tra khả dụng HLV, giá, quan hệ với booking sân và lịch xung đột.
- **Hành vi kỳ vọng** Xác nhận HLV phù hợp và ghi khoản dịch vụ vào Order theo chính sách.
- **Luồng thay thế** Chọn HLV hoặc giờ khác. Đổi lịch cần kiểm tra lại sân liên quan và HLV.
- **Ngoại lệ** Lịch trùng hoặc thiếu cấu hình thì dừng. Hủy hoặc đổi không thành công giữ lịch hiện tại.
- **Hậu điều kiện và dữ liệu** Ghi lượt thuê, HLV, giá, lịch và thay đổi. Kết thúc khi xác nhận hoặc ghi trạng thái hủy. Dữ liệu nghiệp vụ cần theo dõi gồm hồ sơ hlv, phạm vi phục vụ, giờ rảnh, giá, lượt thuê và lịch sử thay đổi.
- **Quy tắc** BR-009, BR-028.
- **Luồng chi tiết** WF-010.
- **Tiêu chí chấp nhận** AC-010, AC-037.
- **Nguồn** LF-09, LF-05.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-009, OQ-004 có trạng thái NEEDS_CLARIFICATION.

## FR-LOYALTY-001 · Tích lũy và theo dõi điểm

- **Mô tả** Mỗi giao dịch đủ điều kiện phát sinh điểm theo chính sách được duyệt.
- **Tác nhân chính** Customer, hệ thống.
- **Tiền điều kiện và kích hoạt** Giao dịch đạt mốc xét điểm đã duyệt. Kiểm tra đối tượng, công thức, ngưỡng và điểm đã ghi từ sự kiện nguồn.
- **Hành vi kỳ vọng** Ghi điểm và cập nhật số dư một lần.
- **Luồng thay thế** Giao dịch không đủ điều kiện kết thúc với số dư cũ.
- **Ngoại lệ** Thiếu cấu hình thì chưa cộng. Khi hoàn, áp dụng điều chỉnh nếu đã có chính sách.
- **Hậu điều kiện và dữ liệu** Ghi biến động gắn giao dịch nguồn. Kết thúc khi đối soát được số dư. Dữ liệu nghiệp vụ cần theo dõi gồm giao dịch điểm, nguồn phát sinh, số dư và điều chỉnh.
- **Quy tắc** BR-010.
- **Luồng chi tiết** WF-011.
- **Tiêu chí chấp nhận** AC-011.
- **Nguồn** LF-03.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-010, OQ-011 có trạng thái NEEDS_CLARIFICATION.

## FR-VOUCHER-001 · Đổi điểm và áp dụng voucher

- **Mô tả** Khách được đổi điểm lấy voucher để áp dụng cho đơn đủ điều kiện.
- **Tác nhân chính** Customer, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Customer chọn phần thưởng. Kiểm tra ngưỡng, điểm khả dụng, trạng thái yêu cầu và điều kiện phát hành.
- **Hành vi kỳ vọng** Trừ điểm và cấp voucher trong cùng thao tác nghiệp vụ.
- **Luồng thay thế** Chọn phần thưởng khác nếu điểm thiếu.
- **Ngoại lệ** Yêu cầu gửi lại không trừ thêm điểm. Khi cấp thất bại, giữ nguyên điểm.
- **Hậu điều kiện và dữ liệu** Ghi giao dịch điểm và voucher. Kết thúc khi khách nhận kết quả đổi. Dữ liệu nghiệp vụ cần theo dõi gồm lần đổi, điểm đã dùng, voucher, trạng thái và đơn sử dụng.
- **Quy tắc** BR-011, BR-029, BR-030.
- **Luồng chi tiết** WF-012, WF-013.
- **Tiêu chí chấp nhận** AC-012, AC-013.
- **Nguồn** LF-03, LF-05.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-010, OQ-011 có trạng thái NEEDS_CLARIFICATION.

## FR-PAY-001 · Thu tiền và xử lý hoàn tiền

- **Mô tả** Đơn được thu đủ trong một lần thanh toán thành công.
- **Tác nhân chính** Customer, Staff.
- **Tiền điều kiện và kích hoạt** Customer chọn phương thức online đã được duyệt. Kiểm tra mã đơn, tổng phải thu, tham chiếu, tình trạng giữ chỗ và kết quả thanh toán.
- **Hành vi kỳ vọng** Ghi một lần thu đủ thành công và cập nhật trạng thái tiền.
- **Luồng thay thế** Kết quả chưa rõ thì chờ đối soát. Tiền đến muộn đi luồng ngoại lệ đã duyệt.
- **Ngoại lệ** Thu thất bại hoặc phản hồi sai số tiền không đánh dấu đã trả. Phản hồi lặp không thu lần hai.
- **Hậu điều kiện và dữ liệu** Ghi lần thanh toán và kết quả. Kết thúc khi xác nhận đã thu, thất bại hoặc chờ xử lý. Dữ liệu nghiệp vụ cần theo dõi gồm lần thu/hoàn, tham chiếu, số tiền, kết quả và giao dịch gốc khi hoàn.
- **Quy tắc** BR-012, BR-031, BR-032.
- **Luồng chi tiết** WF-014, WF-015.
- **Tiêu chí chấp nhận** AC-014, AC-015, AC-032, AC-035.
- **Nguồn** Thiết kế v1.0, mục 1–3, LF-05.
- **Ưu tiên** SHOULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-004, OQ-006, OQ-007, OQ-011, OQ-012 có trạng thái NEEDS_CLARIFICATION.

## FR-EVENT-001 · Quản lý giải đấu

- **Mô tả** Chỉ chủ cơ sở hoặc người quản lý được ủy quyền có thể tổ chức giải.
- **Tác nhân chính** Chủ cơ sở, quản lý được ủy quyền, Customer.
- **Tiền điều kiện và kích hoạt** Chủ cơ sở hoặc quản lý được ủy quyền nhập cấu hình giải. Kiểm tra quyền, khung giải, hạn đăng ký, giới hạn đội và cấu hình bắt buộc.
- **Hành vi kỳ vọng** Tạo giải và công bố cửa sổ đăng ký theo cấu hình được duyệt.
- **Luồng thay thế** Lưu nháp trước khi công bố.
- **Ngoại lệ** Từ chối tổ chức từ Customer hoặc Staff chưa được ủy quyền.
- **Hậu điều kiện và dữ liệu** Ghi cấu hình, người tổ chức và trạng thái. Kết thúc khi lưu nháp hoặc công bố. Dữ liệu nghiệp vụ cần theo dõi gồm giải, cửa sổ đăng ký, đội, thành viên, trận, suất bye, lịch sân và kết quả.
- **Quy tắc** BR-013, BR-026, BR-027.
- **Luồng chi tiết** WF-022, WF-023, WF-024, WF-025.
- **Tiêu chí chấp nhận** AC-022, AC-023, AC-024, AC-025, AC-036.
- **Nguồn** LF-07.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-013, OQ-003 có trạng thái NEEDS_CLARIFICATION.

## FR-RULE-001 · Tra cứu luật chơi pickleball

- **Mô tả** Người dùng có thể đọc thông tin luật chơi pickleball.
- **Tác nhân chính** Khách truy cập.
- **Tiền điều kiện và kích hoạt** Người dùng mở mục luật. Kiểm tra có nội dung sẵn để hiển thị.
- **Hành vi kỳ vọng** Hiển thị nội dung và nguồn phù hợp.
- **Luồng thay thế** Đọc các mục luật đang có.
- **Ngoại lệ** Báo nội dung chưa sẵn sàng khi chưa biên soạn.
- **Hậu điều kiện và dữ liệu** Không cần ghi dữ liệu khi đọc. Kết thúc khi hiển thị. Dữ liệu nghiệp vụ cần theo dõi gồm nội dung luật, nguồn, phiên bản nội dung nếu áp dụng.
- **Quy tắc** BR-014.
- **Luồng chi tiết** WF-028.
- **Tiêu chí chấp nhận** AC-028.
- **Nguồn** LF-08.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED. Các chi tiết chính sách ở OQ-014 có trạng thái NEEDS_CLARIFICATION.

## FR-REPORT-001 · Báo cáo vận hành và thực thu

- **Mô tả** Báo cáo thực thu tính giao dịch thu thành công trừ giao dịch hoàn thành công.
- **Tác nhân chính** Admin.
- **Tiền điều kiện và kích hoạt** Admin chọn kỳ báo cáo được hỗ trợ. Kiểm tra quyền, phạm vi và khoảng thời gian.
- **Hành vi kỳ vọng** Tổng hợp lịch và thực thu theo chỉ số được duyệt.
- **Luồng thay thế** Trả kết quả rỗng nếu kỳ không có giao dịch.
- **Ngoại lệ** Từ chối phạm vi ngoài quyền hoặc bộ lọc sai.
- **Hậu điều kiện và dữ liệu** Đọc dữ liệu nguồn, không sửa giao dịch. Kết thúc khi hiển thị báo cáo. Dữ liệu nghiệp vụ cần theo dõi gồm tiêu chí lọc và dữ liệu nguồn về lịch, thu và hoàn.
- **Quy tắc** BR-015.
- **Luồng chi tiết** WF-029.
- **Tiêu chí chấp nhận** AC-029.
- **Nguồn** Thiết kế v1.0, mục 1–3.
- **Ưu tiên** COULD.
- **Trạng thái** PROPOSED. Các chi tiết chính sách ở OQ-015 có trạng thái NEEDS_CLARIFICATION.

## Ranh giới giao dịch

| Khái niệm | Trách nhiệm |
| --- | --- |
| Order | Nhận diện giao dịch chung, ghi tổng tiền và giảm giá áp dụng. Cách gom buổi và điều chỉnh đơn đã thu chờ OQ-007. |
| Booking | Ghi phiên chơi, nhu cầu sân, lịch sử phân sân và trạng thái vận hành. |
| OrderItem | Ghi khoản sân/dịch vụ tính vào đơn, số lượng, đơn giá và căn cứ giá. |
| Invoice | Phản ánh chứng từ và giá trị đã ghi theo quy trình. Hình thức lưu độc lập chờ pha thiết kế. |
| Payment | Theo dõi từng lần thử thu, kết quả và hoàn nếu có. Chỉ một lần thu đủ thành công cho một Order theo ứng viên baseline. |

Trạng thái chơi và trạng thái tiền có vòng đời riêng. Các tên trên mô tả trách nhiệm nghiệp vụ.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
