# Mission 05 — Mô hình dữ liệu khái niệm

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

Human Project Owner cho phép dùng các baseline dưới đây để lập CDM nháp. Phê duyệt toàn nhóm vẫn đang chờ. Mô hình mô tả thông tin nghiệp vụ, quan hệ và các ràng buộc cần bảo toàn. Chuẩn hóa, định danh kỹ thuật, kiểu dữ liệu và cơ chế khóa thuộc các pha sau.

- Requirements · `bc6fce121ca7d657980e228a041c6765d2822568`
- Use Case · `39b7b702bb01b02ce136c19ebbb0764434a82f0e`
- Activity · `f50b1986f5be0c1d1179d5afedbdb90f8edfa5ba`
- Sequence · `a6542631acb2f3f359c02b962238c63e24ac98ae`

[Sequence và dữ liệu đầu vào](../../sequence-diagrams/README.md) · [Vòng đời nghiệp vụ](../../../requirements/12_BUSINESS_LIFECYCLES.md) · [Câu hỏi mở](../../../requirements/08_OPEN_QUESTIONS.md)

## Danh mục

- [Thực thể và giá trị nghiệp vụ](ENTITY_CATALOG.md)
- [Quan hệ, lực lượng và ràng buộc](RELATIONSHIPS.md)
- [Truy vết và đối chiếu 20 kịch bản](TRACEABILITY.md)

| Sơ đồ | Cách đọc |
| --- | --- |
| [CDM tổng thể](diagrams/00-overview.puml) | Mọi thực thể và các quan hệ chính. Xem ba sơ đồ miền và danh mục quan hệ để đọc toàn bộ lực lượng. |
| [Sân, lịch và Booking](diagrams/01-courts-and-bookings.puml) | Chi nhánh, sân, giờ/giá, phân bổ, Booking và chuỗi. Match xuất hiện ở ranh giới lịch chung. |
| [Order, HLV, thanh toán và ưu đãi](diagrams/02-orders-and-finance.puml) | Order, dịch vụ, HLV, lần thu, giao dịch tài chính, điểm và voucher. |
| [Giải đấu và lịch trận](diagrams/03-tournament.puml) | Giải, đăng ký đội, người chơi, trận, kết quả và đường tiến vòng. Có liên kết tới Court Allocation. |

## Quy ước

- Mã hộp và mã quan hệ dùng cho dẫn chiếu. Tổng số **30 thực thể khái niệm** và **59 quan hệ** phản ánh các trách nhiệm nghiệp vụ cần giữ.
- Số sát đầu A biểu thị số A đối với một cá thể ở đầu kia. Chẳng hạn R-11 có đúng một Court cho một Allocation. Một Court có thể chưa có hoặc có nhiều Allocation.
- Minimum bằng 0 thể hiện tham gia tùy chọn. Điều kiện theo trạng thái và quy tắc loại trừ ghi riêng. Ví dụ, mỗi Allocation có đúng một mục đích dù từng cạnh mục đích nhìn riêng là tùy chọn.
- Mỗi hộp là khái niệm nghiệp vụ. Việc ánh xạ sang cấu trúc lưu trữ sẽ được quyết định ở LDM/PDM.

## Render

```powershell
java -jar <plantuml.jar> -charset UTF-8 -failfast2 -tsvg -o <thu-muc-dau-ra> docs/design/data-models/cdm/diagrams/*.puml
```

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp CDM cho Mission 05.
