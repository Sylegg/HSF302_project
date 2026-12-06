# Yêu cầu phi chức năng

- **Phiên bản** 0.2
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Xác định những thuộc tính chất lượng có thể kiểm tra.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

| ID | Thuộc tính | Yêu cầu dự kiến và cách kiểm tra | Trạng thái | Ưu tiên |
| --- | --- | --- | --- | --- |
| NFR-001 | Bảo mật | Kiểm tra quyền tại máy chủ theo vai trò, nhà sở hữu và chi nhánh. Kiểm chứng truy cập trực tiếp Booking/Order của người khác bị từ chối. | PROPOSED | MUST |
| NFR-002 | Toàn vẹn | Thất bại giữa thao tác nhiều phần không để đơn, lịch, điểm hoặc voucher đi vào trạng thái mâu thuẫn. Kiểm thử lỗi giữa các bước. | PROPOSED | MUST |
| NFR-003 | Tin cậy | Gửi lại yêu cầu thanh toán, đổi điểm hoặc sinh buổi trả cùng kết quả nghiệp vụ đã xử lý. Kiểm tra gián đoạn và đối soát lại. | PROPOSED | MUST |
| NFR-004 | Khả dụng giao diện | Luồng desktop cho thấy ngày, giờ, tổng giá, trạng thái và lỗi hành động được. Kiểm tra bằng tác vụ tìm và xác nhận. | PROPOSED | SHOULD |
| NFR-005 | Bảo trì | Quy tắc giá và phân quyền có nguồn nhất quán, mã yêu cầu ổn định và có truy vết. Kiểm tra khi thay cấu hình có hiệu lực. | PROPOSED | SHOULD |
| NFR-006 | Đồng thời | Khi tranh suất cuối, voucher cuối hoặc một lần thu, kết quả không vượt số khả dụng. Kiểm thử gửi song song. | PROPOSED | MUST |
| NFR-007 | Hiệu năng | Đo các luồng tìm lịch, xác nhận và xem đơn dưới tải đại diện. Mục tiêu, dữ liệu thử và tải dự kiến chờ OQ-015. | NEEDS_CLARIFICATION | SHOULD |
| NFR-008 | Dấu vết | Tra được người thao tác, thời điểm và nguồn khi điều chỉnh lịch, thu, hoàn hoặc điểm. Kiểm tra đối soát qua lịch sử. | PROPOSED | SHOULD |

## Yêu cầu chất lượng phát sinh từ quyết định chính

- NFR-001 bảo vệ quyền theo vai trò, chi nhánh và chủ thể. Phân biệt xác minh qua email OTP với sở hữu số điện thoại. Các tham số, chống lạm dụng và thu hồi phiên còn chờ OQ-001.
- NFR-002 và NFR-006 yêu cầu một thao tác có bảo vệ cho kiểm và giữ nhiều sân, và khi yêu cầu chung thì cả sân/HLV. Dùng cùng kiểm xung đột cho giải và bảo trì. Cách khóa cụ thể thuộc thiết kế.
- NFR-003 và NFR-008 yêu cầu chống lặp yêu cầu Booking, thu, đổi voucher, điểm và hoàn; bảo toàn lịch sử giá, nguồn tiền, bằng chứng và đối soát tiền đến muộn.
- Các yêu cầu kiểm soát nghiệp vụ được chủ dự án xác nhận. Biện pháp kỹ thuật cụ thể và mục tiêu hiệu năng chưa duyệt giữ trạng thái của các mục NFR hiện có.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Đồng bộ quyết định chính cho Mission 01.2B.
