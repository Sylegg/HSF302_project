# Physical Data Model · Pickleball Court Management System

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

Thiết kế vật lý nháp dựa trên [LDM](../ldm/README.md), commit `ab4ca8584e3b4233168971eb97b96e54f1f6e081` trên `docs/system-design`. Thiết kế dùng SQL Server 2022 và compatibility level 160 theo phê duyệt Mission 07 G1. Môi trường SQL Server thực tế được xác minh trong Mission 08.

Mô hình gồm 36 bảng, 273 cột, 36 PK, 72 FK, 87 CHECK, 12 UNIQUE constraint, 13 filtered unique index và 17 nonunique index ngoài PK.

## Tài liệu

- [PHYSICAL_SCHEMA.md](PHYSICAL_SCHEMA.md) · Bảng, cột, khóa, thứ tự tạo và ánh xạ JPA.
- [CONSTRAINTS.md](CONSTRAINTS.md) · CHECK và các điều kiện thực thi ngoài CHECK.
- [INDEXES.md](INDEXES.md) · Tên, khóa, điều kiện lọc và đường truy cập.
- [TRANSACTIONS_AND_LOCKING.md](TRANSACTIONS_AND_LOCKING.md) · Thứ tự khóa, biên transaction và bộ kiểm thử runtime.
- [TRACEABILITY.md](TRACEABILITY.md) · Đối chiếu 36 quan hệ, 36 PK, 72 FK, 29 ràng buộc và 20 kịch bản.

## ERD PlantUML

| Sơ đồ | Phạm vi chính |
| --- | --- |
| [Tổng thể](diagrams/00-physical-overview.puml) | 36 bảng, 72 FK |
| [Tài khoản, sân và Booking](diagrams/01-venue-booking.puml) | 15 bảng |
| [Order, phục vụ, tài chính và Loyalty](diagrams/02-order-finance-loyalty.puml) | 14 bảng |
| [Tournament](diagrams/03-tournament.puml) | 7 bảng |

Các ERD tập trung vào định danh, đích FK và cardinality. Bảng tham chiếu ngoài miền dùng ký hiệu riêng. Dùng từ điển vật lý để tra cột đầy đủ, nullability và ràng buộc điều kiện. Một số FK tùy chọn thuộc quan hệ có điều kiện XOR, kiểm trong catalog.

## Phạm vi và điều kiện chuyển Mission 08

- **BLOCKING FOR PDM** · Chưa phát hiện blocker cho bản nháp thiết kế.
- **BLOCKING FOR DATABASE IMPLEMENTATION** · Xác nhận phiên bản, compatibility, collation, driver/JPA, thiết lập kết nối và isolation. Áp schema trong database kiểm thử được ủy quyền, xác minh catalog và chạy RT-01 đến RT-13 trước khi nghiệm thu triển khai. Kết quả runtime hiện **NOT_RUN**.
- **BLOCKING FOR A DEPENDENT BUSINESS MODULE** · OQ-002 về làm tròn/giá 0, OQ-010/011/012 về điều chỉnh điểm, voucher và tiền muộn/dư, FIND-REQ-014/015 về kết thúc Order và đối soát, cùng namespace tham chiếu nhà cung cấp. Định danh và lưu bằng chứng vẫn triển khai được khi quyết định xử lý ngoại lệ còn mở. Tham số OTP và xử lý phiên bị khóa cần được kiểm hoặc chốt trước khi vận hành xác thực.
- **NON_BLOCKING** · Quy định rút đội theo OQ-013 giới hạn ở thao tác rút đội. Định dạng chứng từ, bố cục báo cáo và tinh chỉnh chỉ mục giữ backlog. Mọi chính sách còn mở giữ trạng thái hiện có.
- **Phê duyệt** · G1 đã duyệt. Tự kiểm tra cấu trúc, render và bàn giao ở G3. G4 review độc lập và phê duyệt kết quả để xuất bản thuộc các bước sau.
