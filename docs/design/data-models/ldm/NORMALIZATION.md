# Chuẩn hóa và dữ liệu lịch sử

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Từ điển](DATA_DICTIONARY.md) · [Ràng buộc](CONSTRAINTS.md) · [Truy vết CDM](TRACEABILITY.md)

Mục tiêu **3NF**. Các thuộc tính thường phụ thuộc vào PK hoặc khóa ứng viên trong phạm vi nghiệp vụ. Các thuộc tính dẫn xuất hiện thời được đọc từ nguồn có thẩm quyền.

| Khu vực | Phụ thuộc hàm và quyết định |
| --- | --- |
| Tài khoản và địa điểm | account_id → vai trò, trạng thái, nhánh Staff khi áp dụng. Liên hệ đã khai báo có tính duy nhất. Giữ xác minh lặp ở account_verification. Branch, danh mục sân và giá là các quan hệ riêng. |
| Mẫu lặp | series_id → kỳ và yêu cầu. slot_id → thứ, khoảng và chuỗi. (slot_id, ngày, khoảng gốc) → occurrence_id; occurrence_id → tối đa một Booking. Không sao chép series_id vào occurrence. |
| Giá và lịch | pricing_rule_id → giá hiệu lực. Booking xác nhận dùng booking_price_block theo phiên nghiệp vụ. booking_history ghi sự kiện, không dùng biểu giá hiện tại để dựng lại tiền cũ. |
| Order, dịch vụ, HLV | order_id → ngữ cảnh và số phải thu; order_item_id → nguồn khoản, giá, lượng giữ lịch sử. Chào dịch vụ do (branch_id, service_id) xác định. Coach Availability tách các khoảng lặp. |
| Thanh toán và điểm | Lần thử thuộc Order. Financial Transaction giữ thực nhận/hoàn; order_collection nối 1–0..1 hai phía cho khoản đủ điều kiện. Điểm lấy theo giao dịch nguồn, không lưu số dư tổng hợp. |
| Giải đấu | (tournament_id, team_no) xác định đội. (tournament_id, customer_account_id) xác định duy nhất đội của Customer trong giải. Match và Team dùng khóa theo giải để giữ nhất quán mà không cần bảng định danh người chơi riêng. |

## Bản chụp và phụ thuộc có kiểm soát

- V-02 CDM được giữ qua giá theo block, giá xác nhận Booking, giá HLV và số tiền/lượng Order Item. Chúng là sự kiện lịch sử. Giá hiện hành ở bảng cấu hình có thể đổi. Số phải thu lưu khi chốt, đối chiếu các khoản và ưu đãi theo quy tắc áp dụng.
- booking_price_block mang booking_id khi history_id trống hoặc đã có. Khi history_id có giá trị, history_id cũng xác định Booking tương ứng. Đây là dữ liệu lặp có kiểm soát để phân biệt phiên giá ban đầu với các phiên lịch sử. K-11 kiểm cả đích và tính duy nhất. Có thể chuẩn hóa tiếp nếu tách phiên giá thành khái niệm riêng ở bước được giao.
- Giữ amount_observed, số tiền yêu cầu, thời điểm, tham chiếu và chứng cứ tài chính như các sự kiện khác nhau. Không lấy amount_due hiện tại thay bằng chứng thu. Order gắn Booking vẫn ghi chi nhánh và chủ thể giao dịch để giữ ngữ cảnh thực tế; với Order gắn Booking kiểm nhất quán địa điểm. Trùng chủ thể hướng tới khả năng đối chiếu, không dùng để suy ra Account của walk-in.
- Trạng thái hiện hành và lịch sử sự kiện phục vụ hai mục đích. Chỉ một revision trận hiện hành; dữ liệu đã bị thay thế vẫn truy xuất được.

**Kết luận:** thiết kế hướng 3NF. Bản chụp, định danh ngữ cảnh lặp và các trường giữ lịch sử được ghi rõ cùng điều kiện nhất quán. Thống kê công suất, số dư điểm và thực thu báo cáo được dẫn xuất.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
