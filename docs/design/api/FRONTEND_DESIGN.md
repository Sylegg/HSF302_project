# Frontend Design · Mission 09

**DRAFT — FOR TEAM REVIEW** · Ánh xạ route hiện có sang REST API của backend. API dùng prefix `/api/v1`. Xem [REST API Contract](API_CONTRACT.md#endpoint-theo-use-case) để tra đầy đủ phương thức, DTO và quyền.

## Trang và React Router

Routes thực tế đối chiếu từ [main/frontend_HSF/src/App.tsx](https://github.com/Sylegg/HSF302_project/blob/main/frontend_HSF/src/App.tsx). Quyền dưới đây là quyền cần áp dụng khi kết nối API. Màn hình vận hành lấy Branch từ phiên Staff hoặc lựa chọn Admin rồi đưa vào path API.

| Route React hiện có | Quyền | API chính |
| --- | --- | --- |
| `/`, `/rules` | Công khai | Foundation summary; UC-036 `GET /rules` |
| `/availability` | Catalog màn hình công khai, tra cứu theo Actor | UC-008/024, `/branches`, `/branches/{branchId}/court-types`, `/availability` và `/bookable-coaches` dưới chi nhánh. Guest cần login trước khi gọi API tra cứu. |
| `/login`, `/register`, `/register/verify`, `/forgot-password` | Guest | UC-001–003, `/auth/csrf`, `/auth/login`, `/auth/register`, `/auth/password/reset` và các bước OTP. Shell gọi `/auth/me`, `/auth/logout`. |
| `/bookings/new`, `/bookings`, `/bookings/:id` | Customer, kiểm chủ ở trang chi tiết | UC-008/009/012/013/019/024, lookup chi nhánh, `/bookings` và các lệnh theo Booking |
| `/recurring/new`, `/recurring/:id` | Customer sở hữu | UC-010/012, `/recurring/preview`, `/recurring`, `/recurring/{seriesId}/confirm`, `/recurring/{seriesId}/cancel` |
| `/orders`, `/orders/:id`, `/orders/:id/payment` | Customer sở hữu | UC-019/021/025/031, `/orders`, `/orders/{orderId}` và các endpoint `service-offerings`, `service-requests`, `voucher`, `payment-attempts`, `payment-status` của Order |
| `/loyalty`, `/tournaments`, `/tournaments/:id` | Customer | UC-030/032/033, `/loyalty`, đổi voucher, `/tournaments`, chi tiết giải, `teams`, `team-registration` |
| `/ops/dashboard`, `/ops/reports`, `/ops/schedule` | Staff được phân công, Admin | UC-037, `/ops/branches/{branchId}/dashboard` và `/reports`; bảng lịch đọc `courtSchedule` |
| `/ops/bookings`, `/ops/maintenance` | Staff được phân công, Admin | UC-008/010–019/024, Booking/Recurring/Maintenance API vận hành. Hợp đồng đặt định kỳ hỗ trợ vận hành khi UI có màn tương ứng. |
| `/ops/orders`, `/ops/orders/:id/collections` | Staff được phân công, Admin | UC-019/021/022/026/031, Order API vận hành gồm dịch vụ, giao/trả, thu và voucher |
| `/ops/tournaments` | Staff được phân công, Admin | UC-034/035, danh sách và chi tiết giải, đóng đăng ký, xếp nhánh, xếp lịch và kết quả trận |
| `/admin/accounts`, `/admin/branches`, `/admin/courts`, `/admin/court-types`, `/admin/prices` | Admin | UC-004–007, accounts, staff, branches, hours, court-types, courts và prices dưới `/admin` |
| `/admin/services`, `/admin/coaches`, `/admin/voucher-offers` | Admin | UC-020/023/029, services, service-offerings, coaches và voucher-offers dưới `/admin`. API vận hành cho phép Staff cùng chi nhánh cập nhật lịch HLV. |
| `/admin/tournaments`, `/admin/reconciliation`, `/admin/refunds`, `/admin/reports` | Admin | UC-027/028/032/037, tournaments, reconciliation, refunds và reports dưới `/admin` |

Routes dùng chung có thể dựng hai chế độ theo Actor. Khi tích hợp, `/ops/reports` cần trỏ tới chế độ báo cáo chi nhánh vì React Router hiện redirect sang `/admin/reports`. `/style-guide` là trang tham khảo giao diện, không có API nghiệp vụ.

## Luồng theo vai trò

- **Customer** · Đăng nhập → chọn chi nhánh, loại sân và giờ → kiểm khả dụng và giá → chọn HLV nếu cần → tạo Booking. Từ Order, đặt dịch vụ, áp voucher đủ điều kiện, chọn thanh toán online hoặc theo dõi thu tại sân. Đặt định kỳ đi theo mẫu → preview → xử lý buổi xung đột → lưu mẫu → xác nhận → đọc kết quả từng buổi. Trang Loyalty cho xem điểm và đổi voucher. Trang giải cho xem lịch đã công bố, đăng ký đội và kiểm trạng thái đăng ký.
- **Staff** · Đăng nhập → vào dashboard của chi nhánh được cấp từ `/auth/me` → xem lịch, nhận walk-in, bảo trì, điều phối hoặc check-in/out. Tại Order, xác nhận dịch vụ, ghi giao/trả hoặc thu tại sân. Quản lý khung khả dụng HLV và vận hành giải theo trạng thái đăng ký, lịch, kết quả.
- **Admin** · Đăng nhập → cấu hình tài khoản, chi nhánh, sân, giá, dịch vụ, HLV, ưu đãi và giải. Chọn chi nhánh khi dùng màn vận hành. Đối soát, hoàn tiền và báo cáo đi qua route Admin được cấp quyền.
- Router đợi `/auth/me` trước khi vào trang bảo vệ, đưa 401 về login và hiển thị 403 khi sai quyền. Kiểm quyền tài nguyên và chi nhánh do API thực thi. Trước request ghi lấy CSRF, làm mới sau login/logout. Chỉ lưu đích quay lại là route nội bộ hợp lệ.

## Trạng thái giao diện

| Luồng | Loading | Empty | Error | Success |
| --- | --- | --- | --- | --- |
| Đăng nhập | Chờ CSRF hoặc submit, khóa gửi lặp | Form trống | 401 báo sai thông tin chung, 403 lấy lại CSRF cho lần gửi tiếp | Điều hướng theo vai trò |
| Đặt sân và HLV | Đang tra lịch hoặc gửi Booking | Hết sân/HLV, cho đổi giờ | 409 tải lại giá/lịch, giữ lựa chọn an toàn; mất phản hồi gửi lại cùng mã yêu cầu | Hiện Booking, Order và bước thu tiếp theo |
| Định kỳ | Chờ preview hoặc confirm | Chưa có buổi phù hợp | Chỉ rõ buổi xung đột, giữ mẫu để sửa | Hiện các buổi và Order tương ứng |
| Thanh toán | Đang kiểm tra trạng thái từ API | Chưa có lần thu | Hiện chờ xác minh, chỉ cho thử lại khi kết quả cũ đã rõ | Hiện trạng thái khoản thu và Booking từ server |
| Sân, dịch vụ và HLV | Đang tải lịch/danh mục hoặc lưu | Chưa có cấu hình/lịch | Hiện lỗi field hoặc xung đột, cho tải lại | Cập nhật danh sách từ response |
| Voucher và giải | Đang tải ưu đãi/giải hoặc gửi | Chưa có ưu đãi/giải đã công bố | Hiện xung đột hoặc từ chối từ API, giữ dữ liệu nhập hợp lệ | Hiện voucher đã cấp hoặc kết quả đăng ký/xếp lịch |
