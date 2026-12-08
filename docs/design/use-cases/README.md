# Mission 02 — Mô hình Use Case

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW
**Nguồn nghiệp vụ** `bc6fce121ca7d657980e228a041c6765d2822568` · [Danh mục yêu cầu](../../README.md)

Human Project Owner chấp thuận dùng baseline này làm đầu vào cho bản thiết kế nháp. Phê duyệt baseline của toàn nhóm vẫn đang chờ. Phạm vi là hệ thống web quản lý sân pickleball và các vai trò đã duyệt.

## Danh mục tác nhân

| Tác nhân | Loại | Phạm vi liên quan |
| --- | --- | --- |
| Guest | Người chưa xác thực | Đăng ký, đăng nhập hoặc khôi phục; đọc luật công khai. |
| Customer | Khách có tài khoản | Tra cứu, đặt sân/HLV, quản lý lượt và giao dịch của mình, đổi điểm và đăng ký đội. |
| Staff | Nhân viên được phân công | Walk-in, vận hành lịch sân/giải, giao nhận dịch vụ, ghi thu tại sân và các tác vụ được cấp trong đúng một chi nhánh. |
| Admin | Quản trị toàn hệ thống | Cấu hình, phân công, tạo giải và duyệt hoàn; chọn chi nhánh khi thực hiện thao tác vận hành. |
| Nhà cung cấp thanh toán | Hệ thống ngoài · hỗ trợ | Tiếp nhận thanh toán online sandbox và cung cấp kết quả/tham chiếu để đối soát. |
| Dịch vụ email | Hệ thống ngoài · hỗ trợ | Chuyển email OTP để xác minh địa chỉ hoặc khôi phục qua email đã xác minh. |

Walk-in là người thụ hưởng của luồng tại quầy do Staff/Admin thực hiện. HLV là người cung cấp dịch vụ được đặt lịch, không có vai trò đăng nhập riêng. Ứng dụng, cơ sở dữ liệu, bộ lập lịch và cơ chế phân sân là thành phần nội bộ.

## Sơ đồ PlantUML

[Sơ đồ tổng thể](diagrams/00-overview.puml) chọn các mục tiêu đại diện để đọc phạm vi và kết nối tác nhân. Sáu sơ đồ nhóm bao phủ đầy đủ **37 Use Case** trong danh mục.

1. [Tài khoản và cấu hình](diagrams/01-accounts-configuration.puml)
2. [Booking và vận hành sân](diagrams/02-booking-court-operations.puml)
3. [Order, dịch vụ và HLV](diagrams/03-orders-services-coaches.puml)
4. [Thanh toán, hoàn tiền và ưu đãi](diagrams/04-payments-loyalty.puml)
5. [Giải đấu](diagrams/05-tournaments.puml)
6. [Luật và báo cáo](diagrams/06-rules-reporting.puml)

Đường liên kết biểu thị tác nhân tham gia. Mô hình hiện dùng association. Phân sân, tính giá, kiểm quyền, kiểm xung đột, cộng điểm và kiểm điều kiện thanh toán nằm trong đặc tả hoặc hậu điều kiện. Luồng tiếp theo được dẫn bằng mã UC trong văn bản. Chỉ thêm `«include»` cho hành vi bắt buộc được dùng chung, `«extend»` cho hành vi bổ sung tại điểm mở rộng và generalization nếu có chuyên biệt hóa thực sự.

Để render thư mục sơ đồ bằng PlantUML cục bộ, chạy `java -jar <plantuml.jar> -charset UTF-8 -tsvg -o <thư-mục-đầu-ra> docs/design/use-cases/diagrams/*.puml`. Sơ đồ nguồn là bản dùng để review.

## Danh mục Use Case

### Tài khoản và cấu hình

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-001](SPECIFICATIONS.md#uc-001) | Đăng ký và xác minh tài khoản | Guest | Dịch vụ email |
| [UC-002](SPECIFICATIONS.md#uc-002) | Đăng nhập | Guest | — |
| [UC-003](SPECIFICATIONS.md#uc-003) | Khôi phục mật khẩu | Guest | Dịch vụ email |
| [UC-004](SPECIFICATIONS.md#uc-004) | Quản trị tài khoản và phân công | Admin | — |
| [UC-005](SPECIFICATIONS.md#uc-005) | Quản lý chi nhánh và giờ hoạt động | Admin | — |
| [UC-006](SPECIFICATIONS.md#uc-006) | Quản lý sân và loại sân | Admin | — |
| [UC-007](SPECIFICATIONS.md#uc-007) | Cấu hình biểu giá sân | Admin | — |

### Booking và vận hành sân

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-008](SPECIFICATIONS.md#uc-008) | Tra cứu sân trống và báo giá | Customer, Staff, Admin | — |
| [UC-009](SPECIFICATIONS.md#uc-009) | Đặt sân theo loại | Customer, Staff, Admin | — |
| [UC-010](SPECIFICATIONS.md#uc-010) | Đặt chuỗi định kỳ | Customer, Staff, Admin | — |
| [UC-011](SPECIFICATIONS.md#uc-011) | Đặt sân walk-in | Staff, Admin | — |
| [UC-012](SPECIFICATIONS.md#uc-012) | Hủy Booking hoặc buổi định kỳ | Customer, Staff, Admin | — |
| [UC-013](SPECIFICATIONS.md#uc-013) | Đổi lịch Booking | Customer, Staff, Admin | — |
| [UC-014](SPECIFICATIONS.md#uc-014) | Check-in | Staff, Admin | — |
| [UC-015](SPECIFICATIONS.md#uc-015) | Check-out | Staff, Admin | — |
| [UC-016](SPECIFICATIONS.md#uc-016) | Xử lý no-show | Staff, Admin | — |
| [UC-017](SPECIFICATIONS.md#uc-017) | Điều phối sân thay thế | Staff, Admin | — |
| [UC-018](SPECIFICATIONS.md#uc-018) | Lập lịch bảo trì | Admin, Staff | — |

### Order, dịch vụ và HLV

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-019](SPECIFICATIONS.md#uc-019) | Xem Booking, Order và chứng từ | Customer, Staff, Admin | — |
| [UC-020](SPECIFICATIONS.md#uc-020) | Quản lý danh mục dịch vụ | Admin | — |
| [UC-021](SPECIFICATIONS.md#uc-021) | Yêu cầu hoặc ghi dịch vụ vào Order | Customer, Staff, Admin | — |
| [UC-022](SPECIFICATIONS.md#uc-022) | Ghi giao và trả vợt | Staff, Admin | — |
| [UC-023](SPECIFICATIONS.md#uc-023) | Quản lý hồ sơ và lịch HLV | Admin, Staff | — |
| [UC-024](SPECIFICATIONS.md#uc-024) | Đặt HLV gắn Booking | Customer, Staff, Admin | — |

### Thanh toán, hoàn tiền và ưu đãi

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-025](SPECIFICATIONS.md#uc-025) | Thanh toán online | Customer | Nhà cung cấp thanh toán |
| [UC-026](SPECIFICATIONS.md#uc-026) | Ghi thanh toán tại sân | Staff, Admin | — |
| [UC-027](SPECIFICATIONS.md#uc-027) | Đối soát kết quả thanh toán | Admin | Nhà cung cấp thanh toán |
| [UC-028](SPECIFICATIONS.md#uc-028) | Xét và ghi nhận hoàn tiền | Admin | — |
| [UC-029](SPECIFICATIONS.md#uc-029) | Quản lý ưu đãi đổi voucher | Admin | — |
| [UC-030](SPECIFICATIONS.md#uc-030) | Đổi điểm lấy voucher | Customer | — |
| [UC-031](SPECIFICATIONS.md#uc-031) | Áp voucher cho Order | Customer, Staff, Admin | — |

### Giải đấu

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-032](SPECIFICATIONS.md#uc-032) | Tạo và công bố giải đấu | Admin | — |
| [UC-033](SPECIFICATIONS.md#uc-033) | Đăng ký đội thi đấu | Customer | — |
| [UC-034](SPECIFICATIONS.md#uc-034) | Xếp nhánh và lịch trận | Staff, Admin | — |
| [UC-035](SPECIFICATIONS.md#uc-035) | Ghi kết quả và tiến vòng | Staff, Admin | — |

### Luật và báo cáo

| Mã | Mục tiêu | Tác nhân chính | Tác nhân hỗ trợ |
| --- | --- | --- | --- |
| [UC-036](SPECIFICATIONS.md#uc-036) | Tra cứu luật chơi | Guest, Customer | — |
| [UC-037](SPECIFICATIONS.md#uc-037) | Xem báo cáo theo quyền | Admin, Staff | — |

## Tài liệu liên quan

- [Đặc tả Use Case](SPECIFICATIONS.md)
- [Ma trận truy vết](TRACEABILITY.md)
- [Quyết định và câu hỏi mở](../../requirements/08_OPEN_QUESTIONS.md)
- [Báo cáo review và backlog](../../reviews/PHASE_01_REVIEW.md)

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp Mission 02.
