# Mission 04 — Sơ đồ trình tự

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

- Requirements · `bc6fce121ca7d657980e228a041c6765d2822568`
- Use Case · `39b7b702bb01b02ce136c19ebbb0764434a82f0e`
- Activity Diagram · `f50b1986f5be0c1d1179d5afedbdb90f8edfa5ba`

Human Project Owner cho phép dùng các baseline trên để thiết kế nháp. Phê duyệt của toàn nhóm vẫn đang chờ. Bộ sơ đồ mô tả tương tác và ranh giới nhất quán cần thiết. Các tên participant và message là tên trách nhiệm nghiệp vụ.

[Activity Diagram](../activity-diagrams/README.md) · [Use Case](../use-cases/README.md) · [Ma trận Sequence Diagram](TRACEABILITY.md)

## Danh mục sơ đồ

| Sơ đồ | Phạm vi chính |
| --- | --- |
| [SD-01 · Đăng ký và xác minh email OTP](diagrams/01-registration-otp.puml) | Đăng ký, gửi OTP ngoài giao dịch, xác minh và từ chối. |
| [SD-02 · Đặt sân theo loại và phân sân](diagrams/02-booking-allocation.puml) | Kiểm giá và giữ đủ sân trong một giao dịch. |
| [SD-03 · Đặt sân định kỳ](diagrams/03-recurring-booking.puml) | Xem trước và xác nhận từng buổi có bảo vệ, không sinh lại. |
| [SD-04 · Thu online, callback và hết giữ](diagrams/04-online-payment.puml) | Chuẩn bị lần thử và xử lý callback/hết hạn ở giao dịch riêng. |
| [SD-05 · Thu tại sân và vận hành sân](diagrams/05-venue-court-operations.puml) | Walk-in, thu đủ một lần, check-in/out và no-show. |
| [SD-06 · Hủy và đổi lịch Booking](diagrams/06-cancel-reschedule.puml) | Hủy, xử lý khác giá và bảo toàn lịch cũ khi đổi thất bại. |
| [SD-07 · Order chính, Order bổ sung và dịch vụ độc lập](diagrams/07-orders-services.puml) | Order chính, Order dịch vụ mới và Order độc lập. |
| [SD-08 · Đặt sân kèm HLV](diagrams/08-court-coach.puml) | Giữ sân và HLV cùng nhau khi đặt chung. |
| [SD-09 · Điểm và voucher](diagrams/09-loyalty-voucher.puml) | Cộng điểm đủ điều kiện, đổi/giữ/dùng voucher và chống lặp. |
| [SD-10 · Hoàn tiền và đối soát tiền đến muộn](diagrams/10-refund-reconciliation.puml) | Đối soát muộn, duyệt hoàn, chứng cứ và điều chỉnh điểm/voucher. |
| [SD-11 · Tạo giải và đăng ký đội](diagrams/11-tournament-registration.puml) | Tạo giải, đăng ký đội và bảo vệ sức chứa/trùng người. |
| [SD-12 · Xếp lịch trận, ghi kết quả và tiến vòng](diagrams/12-match-scheduling-results.puml) | Xếp trận, BYE, kết quả, hiệu chỉnh và tiến vòng. |

## Quy ước kiến trúc và giao dịch

- **Browser / View** biểu diễn frontend React trong trình duyệt. **Controller** biểu diễn điểm vào REST, điều phối HTTP/JSON và tiếp nhận kết quả tích hợp. **Service** thực thi chính sách, đối chiếu quyền theo vai trò, chi nhánh, chủ thể và trạng thái nghiệp vụ. Kiểm phiên và vai trò ở máy chủ theo Spring Security, kể cả khi sơ đồ rút gọn participant kiểm tra.
- **Repository** biểu diễn truy cập dữ liệu qua Spring Data JPA/Hibernate. **SQL Server** biểu diễn nơi lưu và cập nhật có điều kiện. Service chịu trách nhiệm ranh giới giao dịch. Các nhóm `GD-*` là ranh giới logic của thao tác cục bộ. Chỉ commit trạng thái hợp lệ và rollback toàn bộ ghi dở khi thao tác nguyên tử lỗi.
- Mũi tên gọi trực tiếp và trả kết quả thể hiện tương tác đồng bộ trong mô hình. Callback có thể đến bất đồng bộ. Một lần xử lý callback hoặc hết hạn có thể lặp hoặc tranh thứ tự với lần khác. Hai đường đi là các sự kiện được xử lý riêng. Cần kiểm lại trạng thái ngay khi cập nhật.
- Kết thúc giao dịch cục bộ trước khi chờ người dùng, gửi email, khởi tạo hoặc xác minh thanh toán và thực hiện hay đối soát hoàn với nhà cung cấp. Việc ghi lại kết quả ở giao dịch sau dùng tham chiếu và kiểm chống lặp. Rollback cục bộ chỉ tác động dữ liệu nội bộ.
- `ref` chỉ tương tác tái sử dụng hoặc luồng tiếp nối. `alt`, `opt` và `loop` thể hiện điều kiện, bước tùy chọn và thao tác lặp. Sơ đồ chưa quy định class, endpoint, cơ chế khóa SQL, cơ sở dữ liệu vật lý hoặc hạ tầng bổ sung.

## Nhu cầu dữ liệu bàn giao cho các pha tiếp theo

Các mục dưới đây là thông tin nghiệp vụ cần lưu hoặc truy xuất. Việc định hình quan hệ, định danh kỹ thuật, kiểu dữ liệu và ràng buộc vật lý thuộc các pha được giao sau.

| Nhóm dữ liệu | Thông tin cần lưu hoặc truy xuất | Nguồn SD |
| --- | --- | --- |
| Tài khoản và quyền | Vai trò, trạng thái tài khoản, phạm vi chi nhánh của Staff, ngữ cảnh thao tác của Admin, địa chỉ email và kết quả xác minh. Theo dõi yêu cầu OTP theo chính sách được duyệt. | SD-01, SD-05, SD-11 |
| Chi nhánh, sân, lịch và giá | Loại và mã sân, giờ chi nhánh, khoảng/giá hiệu lực, trạng thái khai thác, phân bổ sân, giờ bắt đầu/kết thúc và hạn giữ. Bao phủ lịch giải và bảo trì khi kiểm xung đột. | SD-02, SD-03, SD-08, SD-12 |
| Booking và chuỗi | Nhu cầu sân, cách đặt/thu, trạng thái và mốc thao tác, kết quả phân đủ sân, giá đã xác nhận, buổi gốc của chuỗi và lịch sử hủy/đổi. Lưu ngữ cảnh chống ghi trùng. | SD-02, SD-03, SD-05, SD-06 |
| Order, dịch vụ và HLV | Phân biệt Order chính, bổ sung hoặc độc lập. Lưu lượng, đơn giá, số tiền đã chốt, điều kiện/xác nhận phục vụ, giao trả vợt, chi nhánh, khoảng thuê và lịch khả dụng HLV. | SD-07, SD-08 |
| Payment, hoàn và đối soát | Số phải thu, lần thử và tham chiếu, bằng chứng thanh toán, trạng thái giữ lúc xử lý, kết quả chờ đối soát, khoản hoàn đủ điều kiện, liên kết thu gốc và bằng chứng hoàn. | SD-04, SD-05, SD-10 |
| Điểm và voucher | Sự kiện thu và hoàn tất phục vụ, thực trả đủ điều kiện, lịch sử cộng/trừ có nguồn, ưu đãi, giữ/dùng/giải phóng voucher và liên kết Order hoặc khoản hoàn liên quan. | SD-09, SD-10 |
| Giải đấu | Chi nhánh giải, cửa sổ đăng ký, sức chứa, đội/thành viên, bằng chứng dùng để chống trùng người, nhánh và BYE, lịch sân/đội/người chơi, kết quả và lịch sử hiệu chỉnh. | SD-11, SD-12 |

## Render

Chạy từ thư mục repo:

```powershell
java -jar <plantuml.jar> -charset UTF-8 -failfast2 -tsvg -o <thu-muc-dau-ra> docs/design/sequence-diagrams/diagrams/*.puml
```

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bộ sơ đồ trình tự và ghi nhu cầu dữ liệu bàn giao.
