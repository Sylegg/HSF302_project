# Tác nhân và phân quyền

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Ghi quyền theo vai trò, sở hữu dữ liệu và phạm vi chi nhánh.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## Trạng thái tác nhân

- **CONFIRMED theo LF** · Customer thực hiện đặt sân, đổi thưởng và đăng ký giải. Chủ cơ sở hoặc quản lý được ủy quyền tổ chức giải. Cách ánh xạ quyền tổ chức sang Admin/Staff chờ OQ-013.
- **PROPOSED từ v1.0** · Admin quản lý toàn hệ thống. Staff thao tác trong chi nhánh được phân công. Staff hỗ trợ khách vãng lai. Customer xem dữ liệu của mình.
- **NEEDS_CLARIFICATION** · Coach là người cung cấp dịch vụ. Việc Coach tự đăng nhập và quản lý lịch chờ OQ-009. Khách vãng lai và khách truy cập là chủ thể nghiệp vụ, không mặc định có tài khoản.

| Thao tác | Admin | Staff | Customer | Khách truy cập/vãng lai | Coach |
| --- | --- | --- | --- | --- | --- |
| Cấu hình chi nhánh, sân và giá | P | Cấu hình chờ OQ-001 | — | — | — |
| Tìm sân và đọc luật | P | P | Có | Đọc luật, phạm vi tìm sân chờ nhóm | — |
| Đặt, đổi, hủy và xem Order | Theo quyền cấu hình | P trong chi nhánh | Booking/Order của mình | Walk-in qua Staff (P) | — |
| Check-in/out, no-show và thu tại sân | Theo quyền cấu hình | P trong chi nhánh | — | Qua Staff | — |
| Tích/đổi điểm và dùng voucher | Cấu hình chờ duyệt | Hỗ trợ chờ duyệt | Của mình | Chờ điều kiện chương trình | — |
| Tổ chức giải | Khi được ủy quyền | Chờ OQ-013 và phải được ủy quyền | — | — | — |
| Đăng ký đội | — | Hỗ trợ chờ duyệt | Có | Chờ OQ-013 | — |
| Quản lý lịch HLV | Chờ OQ-009 | Chờ OQ-009 | Chọn nhu cầu | — | Chờ OQ-009 |
| Xem báo cáo | P | Chờ phạm vi | — | — | — |

P biểu thị đề xuất, dấu — biểu thị chưa cấp quyền. Xác nhận quyền trên từng thao tác và từng bản ghi, kể cả khi người dùng truy cập trực tiếp bằng mã định danh.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
