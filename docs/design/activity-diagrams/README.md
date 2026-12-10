# Mission 03 — Sơ đồ hoạt động

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

- [Requirements Baseline](../../requirements/01_PROJECT_OVERVIEW.md) · `bc6fce121ca7d657980e228a041c6765d2822568`.
- [Use Case Baseline](../use-cases/README.md) · `39b7b702bb01b02ce136c19ebbb0764434a82f0e`.

Human Project Owner cho phép dùng hai baseline làm đầu vào thiết kế nháp. Phê duyệt của toàn nhóm vẫn đang chờ. Bộ sơ đồ mô tả các luồng nghiệp vụ chính và ngoại lệ có căn cứ. Các ngoại lệ chưa chốt được ghi tại điểm ảnh hưởng và trong [ma trận truy vết](TRACEABILITY.md).

## Danh mục

| Sơ đồ | Nội dung trọng tâm |
| --- | --- |
| [AD-01 · Đăng ký và xác minh email OTP](diagrams/01-registration-otp.puml) | Xác minh email; từ chối dữ liệu hoặc OTP sai và lỗi gửi. |
| [AD-02 · Đặt sân và phân sân tự động](diagrams/02-booking-allocation.puml) | Giá theo block; giữ tất cả sân hoặc không giữ sân nào. |
| [AD-03 · Đặt sân định kỳ](diagrams/03-recurring-booking.puml) | Xem trước, thay/loại buổi xung đột, kiểm lại và Order riêng. |
| [AD-04 · Thanh toán online và tại sân](diagrams/04-payment.puml) | Thu online/tại sân, hết giữ, tiền đến muộn và điều kiện xác nhận. |
| [AD-05 · Walk-in, check-in, check-out và no-show](diagrams/05-court-operations.puml) | Quyền tại chi nhánh, mốc check-in/no-show, trả sân. |
| [AD-06 · Hủy và đổi lịch Booking](diagrams/06-cancel-reschedule.puml) | Hủy/đổi, xử lý từng buổi, giá cũ và nhánh khác giá. |
| [AD-07 · Order và dịch vụ bổ sung](diagrams/07-order-services.puml) | Xác nhận khả dụng, Order độc lập/bổ sung và bảo toàn số tiền. |
| [AD-08 · Đặt sân kèm HLV](diagrams/08-court-coach.puml) | Đặt HLV gắn Booking và kiểm giữ đồng thời hai tài nguyên. |
| [AD-09 · Tích điểm, đổi và sử dụng voucher](diagrams/09-loyalty-voucher.puml) | Cộng điểm trên Order đủ điều kiện và quản lý vòng giữ voucher. |
| [AD-10 · Hoàn tiền và đối soát tiền đến muộn](diagrams/10-refund-reconciliation.puml) | Giữ thu gốc, hoàn theo bằng chứng và đối soát tiền muộn. |
| [AD-11 · Đăng ký giải, xếp nhánh và tiến vòng](diagrams/11-tournament.puml) | Đội đôi, giới hạn đội, xung đột sân, BYE và kết quả. |

## Quy ước

- Swimlane chỉ bên chịu trách nhiệm ở từng bước. Lane ghép Staff/Admin thể hiện các vai trò có thể thực hiện cùng nghiệp vụ theo phạm vi quyền. Tuyến qua email và nhà cung cấp thanh toán thể hiện trao đổi với dịch vụ ngoài.
- Mỗi sơ đồ bắt đầu bằng initial node và kết thúc bằng activity final ở mọi đường dừng. Guard ghi trong ngoặc vuông. Các nhánh điều kiện được nhập lại khi có hành vi chung tiếp theo. Bản nháp không dùng fork/join. Kiểm và giữ nhiều tài nguyên nguyên tử là một hành động nghiệp vụ.
- Dẫn AD khác để chỉ luồng liên quan hoặc bước bàn giao. Thông báo từ chối, chờ quyết định, chờ đối soát và hoàn thành là các kết quả khác nhau. Điểm kết thúc trên sơ đồ chỉ kết thúc phạm vi activity đang mô tả.
- Sơ đồ không thay đổi quy tắc trong baseline. Các điều kiện chưa được duyệt giữ liên kết OQ/finding và cần được giải quyết trước khi triển khai phần phụ thuộc.

## Render

Chạy từ thư mục repo:

```powershell
java -jar <plantuml.jar> -charset UTF-8 -failfast2 -tsvg -o <thu-muc-dau-ra> docs/design/activity-diagrams/diagrams/*.puml
```

Mã nguồn PlantUML là bản để review. Kết quả render kiểm tra cú pháp và khả năng hiển thị.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bộ sơ đồ hoạt động ở trạng thái nháp.
