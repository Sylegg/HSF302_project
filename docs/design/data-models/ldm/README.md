# Mission 06 — Mô hình dữ liệu logic

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[CDM baseline](../cdm/README.md) · `2e4151adc509ea12d4f240c068c9cf2db565f49a`

Human Project Owner phê duyệt CDM làm đầu vào cho LDM nháp và bổ sung quyết định OQ-001/OQ-013 tại Gate G1 ngày 2026-12-06. Xem [bằng chứng và phần cần đồng bộ ngược](TRACEABILITY.md). Baseline yêu cầu hiện có được giữ nguyên.

## Tài liệu

- [Từ điển dữ liệu](DATA_DICTIONARY.md) — thuộc tính, miền, khóa, tính bắt buộc và lịch sử.
- [Quan hệ](RELATIONSHIPS.md) — FK, tùy chọn, bội số nghiệp vụ và điều kiện đích.
- [Ràng buộc](CONSTRAINTS.md) — khóa, miền, quyền và giao dịch.
- [Chuẩn hóa](NORMALIZATION.md) — phụ thuộc hàm và bản chụp dữ liệu có chủ đích.
- [Truy vết](TRACEABILITY.md) — 30 khái niệm, 59 quan hệ CDM và 20 kịch bản.

| Sơ đồ | Phạm vi |
| --- | --- |
| [LDM tổng thể](diagrams/00-overview.puml) | Đủ quan hệ logic và các kết nối chính. Xem sơ đồ miền cho các FK còn lại. |
| [Tài khoản, lịch sân, Booking và HLV](diagrams/01-booking-and-allocation.puml) | Lịch sân chung, đặt lặp, giá, Account và lịch HLV. |
| [Order, thanh toán, điểm và voucher](diagrams/02-orders-finance.puml) | Order, lịch sử khoản mua, lần thử, ghi thu/hoàn và ưu đãi. |
| [Tournament và lịch trận](diagrams/03-tournament.puml) | Đội, người chơi, trận, kết quả và đường tiến vòng. |

## Phạm vi

36 quan hệ, 36 PK, 72 FK logic (mỗi FK ghép được tính một) và 29 quy tắc trong catalog. Kiểu dữ liệu là miền logic. Việc thực thi trên SQL Server, cấu trúc vật lý và phương thức khóa thuộc PDM. Dữ liệu tổng hợp báo cáo được dẫn xuất từ dữ liệu nghiệp vụ.

| Miền | Quan hệ |
| --- | --- |
| Tài khoản và xác minh | `account`, `account_verification` |
| Chi nhánh, sân và giá | `branch`, `court_type`, `court`, `operating_hours`, `pricing_rule`, `maintenance`, `court_allocation` |
| Booking và chuỗi | `booking`, `booking_history`, `booking_price_block`, `recurring_series`, `recurring_slot`, `recurring_occurrence` |
| Order, dịch vụ và HLV | `order`, `order_item`, `service`, `branch_service_offering`, `coach`, `coach_availability`, `coach_reservation` |
| Thu, hoàn và đối soát | `payment_attempt`, `financial_transaction`, `order_collection` |
| Điểm và voucher | `point_transaction`, `voucher_offer`, `voucher`, `voucher_usage` |
| Giải đấu | `tournament`, `team`, `team_member`, `match`, `match_team`, `match_result_revision`, `match_progression` |

## Render

```powershell
java -jar <plantuml.jar> -charset UTF-8 -failfast2 -tsvg -o <thu-muc-dau-ra> docs/design/data-models/ldm/diagrams/*.puml
```

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
