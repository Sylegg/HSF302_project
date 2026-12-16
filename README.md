# Pickleball Court Management System

Dự án môn học HSF302 về quản lý và vận hành sân pickleball.

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa ứng dụng Spring Boot, migration SQL Server và kiểm thử.

## Chạy trên máy local

Cài JDK 21, Node.js 22 trở lên và SQL Server 2019 trở lên. Tạo database `HSF302_Foundation_Dev` với compatibility level từ 150. Tài khoản SQL Server cần quyền chạy migration và thao tác dữ liệu.

Khi đã có `backend/.env`, chạy `mvn spring-boot:run` từ thư mục gốc hoặc `backend/`. Spring Boot đọc file này theo cú pháp Java Properties. Maven chuẩn bị thư viện xác thực SQL Server trên Windows x64. File `.env` dùng cho máy local và được Git bỏ qua.

Nếu dùng SQL Authentication và cấu hình bằng biến môi trường, mở PowerShell 7.2 trở lên từ thư mục gốc:

```powershell
cd backend
$env:DB_USER = Read-Host 'Tài khoản SQL Server'
$env:DB_PASSWORD = Read-Host 'Mật khẩu SQL Server' -MaskInput
$env:SERVER_ADDRESS = '127.0.0.1'
$env:SERVER_PORT = '8080'
$env:SESSION_COOKIE_SECURE = 'false'
.\mvnw.cmd spring-boot:run
```

Backend mặc định kết nối SQL Server local ở cổng `1433`. Đặt `DB_URL` trước khi chạy nếu cần dùng máy chủ, cổng hoặc cấu hình JDBC khác. Flyway chạy migration khi backend khởi động.
`application.yml` đặt `spring.profiles.default: dev`, nên chạy local không cần chọn profile. `SPRING_PROFILES_ACTIVE=test` hoặc `SPRING_PROFILES_ACTIVE=prod` sẽ ghi đè profile mặc định.

Mở PowerShell thứ hai ở thư mục gốc:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Mở `http://localhost:5173`. Vite chuyển tiếp `/api` đến backend để UI dùng session cookie và CSRF cùng origin. Trang `/rules` mở được ngay với vai trò khách.

### 3. Đăng nhập bằng tài khoản demo

Profile `dev` (mặc định khi không chỉ định profile khác) tạo dữ liệu mẫu tại **Chi nhánh Demo**. `DEV_SAMPLE_PASSWORD` là mật khẩu chung cho tài khoản mẫu, tối thiểu 12 ký tự và tối đa 72 byte UTF-8; nếu không đặt biến này, giá trị mặc định là `CourtLine@2026`. Khi ứng dụng khởi động, các tài khoản mẫu bên dưới được đồng bộ lại mật khẩu này. Đăng nhập bằng số điện thoại tại `/login`; route `/tv2/demo-login` chỉ dành cho dữ liệu demo TV2.

| Vai trò | Số điện thoại | Màn hình để kiểm tra |
| --- | --- | --- |
| Admin | `0900000001`, `+12025550100` | Quản trị tài khoản, chi nhánh, sân và dịch vụ |
| Staff | `0900000002`, `+12025550101` | Quản lý Order và vận hành Chi nhánh Demo |
| Customer | `0900000003`, `+12025550102`, `+12025550103` | Đăng ký, đặt sân và tra cứu Order cá nhân |

Tra cứu dữ liệu thật và báo giá ở `/availability`. Tra cứu mẫu từ trang chủ ở `/demo/availability`. Các tài khoản `+120...` giữ nguyên vai trò tương thích với demo TV2; số điện thoại `090...` đăng nhập qua luồng tài khoản CourtLine.

## Migration và module

- `backend/src/main/resources/db/migration/` chứa migration nền theo PDM. Flyway chạy trước Hibernate. Hibernate dùng `validate` cho các Entity đã có. Profile dev nạp thêm seed từ `db/devseed/`. V3 bổ sung tên hiển thị tài khoản; V4 cho phép trạng thái trả vợt lũy kế `partially_returned` và `returned`.
- Các chú thích SQL Server 2022 trong migration V1 và PDM ghi lại baseline thiết kế ban đầu. V2 giữ 36 bảng và bổ sung `booking_request_id`, `booking_request_fingerprint`, một CHECK và một filtered unique index trên `booking` so với PDM xuất bản. ID được gắn với `created_by_account_id` từ server. Walk-in dùng ID nhân viên thao tác. `BookingRequestGuard` chạy trong transaction tạo Booking, trước khóa tài nguyên, và chỉ gọi writer khi chưa có kết quả. Writer phải ghi Booking, Order chính và các phân bổ trong cùng transaction, đồng thời flush nếu dùng JPA trước khi trả Booking ID. Kiểm quyền cả đường tạo mới và gửi lại.
- Package gốc là `vn.edu.hsf302.pickleball`. Mã Java chia theo lớp: `config`, `controller`, `dto`, `entity`, `repository` và `service`. Có thể nhóm lớp theo nghiệp vụ bên trong từng package. Ví dụ, Tournament đặt interface ở `service.tournament` và lớp triển khai ở `service.tournament.impl`. Các nhóm tiếp tục sở hữu hợp đồng theo phạm vi nghiệp vụ. Xem [hợp đồng module](docs/design/api/SERVICE_CONTRACTS.md).

## Kiểm tra

- Từ `backend/`, chạy `.\mvnw.cmd verify` (Linux/macOS dùng `sh ./mvnw verify`) để kiểm build, fingerprint và REST/Security.
- Đặt `DB_TEST_URL` cho đúng `HSF302_Foundation_Test`, cùng `DB_TEST_USER` và `DB_TEST_PASSWORD` nếu dùng SQL Authentication. Sau khi dừng Backend, trong cùng cửa sổ PowerShell chạy `Remove-Item Env:SPRING_PROFILES_ACTIVE -ErrorAction SilentlyContinue`, rồi chạy `.\mvnw.cmd verify`. Flyway áp các migration vào database test. Các test SQL Server kiểm tra giao dịch, đồng thời và rollback của lịch sân, biểu giá, bảo trì và chống gửi lại Booking. Khi thiếu URL, các test cần SQL Server được bỏ qua.
- Từ `frontend/`, chạy `npm.cmd run build` để kiểm tra TypeScript và build Vite. Kết quả nằm trong `frontend/dist/`.
- Sau khi migrate test, chạy `backend/src/test/sql/RT01_schema.sql` và `backend/src/test/sql/constraints.sql` bằng `sqlcmd -b` trên database test. Kiểm catalog và một số ràng buộc RT-02, RT-06, RT-08, RT-09, RT-10. Các luồng xuyên Service còn lại theo [RT-01 đến RT-13](docs/design/data-models/pdm/TRANSACTIONS_AND_LOCKING.md#kiểm-thử-bắt-buộc-trong-mission-08) và cần chạy khi module tương ứng có triển khai.
