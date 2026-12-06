# Câu hỏi mở

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Giao các quyết định còn mở cho người có thẩm quyền.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

Tất cả câu hỏi dưới đây có trạng thái NEEDS_CLARIFICATION. Thông số định lượng chưa chốt là TBD. Cột chặn chỉ phần thiết kế hoặc nghiệm thu phụ thuộc.

| ID | Bối cảnh và quyết định cần chốt | Lựa chọn | Khuyến nghị | Đánh đổi | FR ảnh hưởng | Chủ quyết định | Chặn |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OQ-001 | Phân vai và đăng ký | Staff một hoặc nhiều chi nhánh, quyền cấu hình, quyền walk-in, định danh bắt buộc và kích hoạt tài khoản | Một chi nhánh và quyền tối thiểu theo dự thảo | Đơn giản hóa kiểm quyền, cần cơ chế hỗ trợ ca liên chi nhánh nếu vận hành đòi hỏi | FR-AUTH-001 | Nhóm | Mô hình quyền |
| OQ-002 | Giờ hoạt động và giá | Block 30 phút hoặc linh hoạt, giờ qua đêm, múi giờ, ngày lễ, giới hạn thời lượng, giá thiếu hoặc trùng, giá qua nhiều khung | Giữ block 30 phút dự kiến, báo lỗi khi thiếu hoặc trùng giá, chốt thời gian theo giờ chi nhánh | Dễ báo giá và kiểm tra lịch, giảm linh hoạt | FR-BRANCH-001, FR-COURT-001, FR-PRICE-001, FR-BOOK-001 | Nhóm và giảng viên | Đặt sân và định giá |
| OQ-003 | Thời điểm phân sân | A phân sân khi xác nhận hoặc B phân khi check-in | A. Kiểm tra và phân đủ sân ngay khi xác nhận, hỗ trợ thay thế khi sân hỏng | A cho biết tài nguyên đã giữ, giảm phức tạp kiểm sức chứa và xung đột giải/bảo trì, đổi sân cần cập nhật lịch. B linh hoạt tại quầy nhưng phải giữ công suất theo toàn khoảng, xét lịch chặn theo sân, tái kiểm khi check-in và có thể phát sinh điều phối lại | FR-COURT-001, FR-BOOK-001, FR-EVENT-001 | Giảng viên và nhóm | Lịch và phân sân |
| OQ-004 | Vòng đời booking và sự cố | Một hoặc nhiều sân, hạn hủy/đổi, giá chênh lệch, sân hỏng, check-in/out, no-show 15 phút hay cấu hình, dịch vụ đi kèm | Thử mô hình nhiều sân cùng khung như dự thảo, giữ nguyên lịch cũ nếu đổi thất bại, cho Staff xử lý no-show sau mốc đã duyệt | Giữ nhất quán cho khách nhưng tăng chi phí điều phối và số ngoại lệ | FR-BOOK-001, FR-COACH-001, FR-PAY-001 | Nhóm và giảng viên | Booking và hủy đổi |
| OQ-005 | Mẫu lặp và xung đột | Theo tuần hoặc lịch tùy chọn, một hoặc nhiều thứ/khung giờ, kỳ hữu hạn, xác nhận tất cả hoặc từng buổi, thay sân và hủy cả chuỗi | Lịch tuần hữu hạn, báo xung đột theo buổi và xin khách xác nhận lại trước khi ghi | Xác nhận toàn bộ dễ hiểu nhưng có thể bỏ lỡ các buổi trống | FR-REC-001 | Giảng viên và nhóm | Lịch định kỳ |
| OQ-006 | Giá và thu tiền chuỗi | Giá theo buổi hoặc theo chuỗi, thanh toán đủ cả chuỗi hoặc đủ từng Order độc lập, xử lý buổi hủy | Báo giá theo ngày thực tế, cân nhắc một Order mỗi buổi để thu đủ từng đơn | Thu theo buổi linh hoạt nhưng nhiều giao dịch, thu cả chuỗi tăng nhu cầu xử lý hủy từng buổi | FR-REC-001, FR-PAY-001 | Giảng viên và nhóm | Định giá và thanh toán định kỳ |
| OQ-007 | Phạm vi Order và chứng từ | Bán độc lập hay có Booking, một Order cho một buổi hay nhiều buổi, thêm khoản sau thu, Invoice độc lập hay chứng từ dẫn xuất | Bắt đầu với Order gắn Booking và chốt khoản trước thu. Giữ quyết định Invoice sang pha thiết kế | Giảm điều chỉnh tài chính, giới hạn bán tại quầy và khoản phát sinh sau thanh toán | FR-ORDER-001, FR-SERVICE-001, FR-PAY-001 | Giảng viên và nhóm | Phạm vi đơn và tài chính |
| OQ-008 | Khả dụng dịch vụ | Bật/tắt phục vụ hoặc giới hạn đơn giản theo khoảng thuê, điều kiện trả muộn/hỏng/mất | Chỉ bật/tắt nếu vận hành đáp ứng, xác nhận riêng nếu vợt cần hạn mức | Giới hạn giảm hứa quá số lượng nhưng cần xử lý tranh suất và giao trả | FR-SERVICE-001 | Nhóm và giảng viên | Dịch vụ |
| OQ-009 | Chính sách HLV | Bắt buộc sân hay thuê độc lập, một hay nhiều chi nhánh, tài khoản riêng hay nhân sự quản lý, khách chọn hay tự phân, đơn vị giá/giới hạn/hủy đổi | Khởi đầu gắn sân, HLV do quản lý cập nhật, dùng lịch HLV chung để chống trùng | Ít quyền và dễ phối lịch, hạn chế khả năng phục vụ nhiều chi nhánh | FR-COACH-001 | Giảng viên và nhóm | Coach |
| OQ-010 | Tích và đổi điểm | Mốc ghi điểm, công thức, chi tối thiểu, ngưỡng đổi, điểm hết hạn | Gắn điểm với giao dịch đã xác nhận, lưu lịch sử từng biến động | Dễ đối soát nhưng cần điều chỉnh khi hoàn hoặc điểm đã tiêu | FR-LOYALTY-001, FR-VOUCHER-001 | Giảng viên và nhóm | Loyalty |
| OQ-011 | Voucher, hủy và hoàn | Hạn, giới hạn, kết hợp, đơn đủ điều kiện, thu hồi điểm đã tiêu, trả điểm/voucher khi hủy hoặc hoàn | Một voucher mỗi đơn để nhóm xem xét, xác định mốc ghi dùng và xử lý bù trước khi mở đổi | Ít trường hợp cạnh tranh hơn, hạn chế khuyến mãi kết hợp | FR-LOYALTY-001, FR-VOUCHER-001, FR-PAY-001 | Giảng viên và nhóm | Voucher và hoàn tiền |
| OQ-012 | Thanh toán và hoàn tiền | Kênh online, giữ chỗ và tiền về muộn, đối soát, phí/mức/hạn hoàn và quyền duyệt, xử lý đơn có voucher | Chỉ công nhận đủ tiền khi có kết quả đối soát, đưa tiền về muộn vào luồng ngoại lệ | Hạn chế xác nhận nhầm, cần quy trình xử lý khoản đã nhận | FR-PAY-001 | Nhóm và giảng viên | Payment |
| OQ-013 | Thể lệ và vận hành giải | Staff được ủy quyền ra sao, điều kiện người chơi, số thành viên/đội, mở đóng, xác nhận, miễn phí, hạt giống/BYE, sửa kết quả hoặc hủy giải | Giữ ứng viên loại trực tiếp miễn phí, chốt đội trước khi sinh bracket và ghi lý do sửa | Dễ vận hành, cần chính sách khi số đội lẻ hoặc trận sau đã diễn ra | FR-EVENT-001 | Giảng viên và nhóm | Giải đấu |
| OQ-014 | Nội dung luật | Tĩnh hoặc quản trị nội dung | Tĩnh, nhóm duy trì nguồn và phiên bản | Ít công sức, cập nhật qua quy trình phát hành | FR-RULE-001 | Nhóm | Chặn riêng thiết kế quản trị nội dung |
| OQ-015 | Đề gốc, chỉ số và yêu cầu vận hành | Báo cáo lịch/thực thu hoặc mở rộng, rubric, tải dự kiến, thời gian phản hồi và lưu dữ liệu | Xác nhận rubric, ưu tiên báo cáo lịch và thực thu nếu được yêu cầu | Giữ phạm vi hẹp, cần tiêu chí nghiệm thu khi có tải dự kiến | FR-REPORT-001 | Nhóm và giảng viên | Rubric chặn chốt phạm vi, chỉ số chặn riêng nghiệm thu liên quan |

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
