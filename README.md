# Pickleball Court Management System

Dự án môn học HSF302 về quản lý và vận hành sân pickleball.

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa ứng dụng Spring Boot, migration SQL Server và kiểm thử.

## Chạy trên máy local

Cài JDK 21, Node.js 22 trở lên và SQL Server 2019 trở lên. Tạo database `HSF302_Foundation_Dev` với compatibility level từ 150. Tài khoản SQL Server cần quyền chạy migration và thao tác dữ liệu.

Mở PowerShell 7.2 trở lên từ thư mục gốc:

```powershell
cd backend
$env:DB_USER = Read-Host 'Tài khoản SQL Server'
$env:DB_PASSWORD = Read-Host 'Mật khẩu SQL Server' -MaskInput
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:SERVER_ADDRESS = '127.0.0.1'
$env:SERVER_PORT = '8080'
$env:SESSION_COOKIE_SECURE = 'false'
.\mvnw.cmd spring-boot:run
```

Backend mặc định kết nối SQL Server local ở cổng `1433`. Đặt `DB_URL` trước khi chạy nếu cần dùng máy chủ, cổng hoặc cấu hình JDBC khác. Flyway chạy migration khi backend khởi động.

Mở PowerShell thứ hai ở thư mục gốc:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Mở http://127.0.0.1:5173/login và chọn một tài khoản mẫu. Vite chuyển tiếp `/api` đến backend ở cổng `8080`. Profile `dev` tạo hoặc cập nhật tài khoản mẫu trong database dev/test, nên dùng profile này với database riêng để kiểm thử.

## Kiểm tra

- Từ `frontend/`, chạy `npm.cmd run build`.
- Từ `backend/`, chạy `.\mvnw.cmd verify`. Cấu hình `DB_TEST_URL`, `DB_TEST_USER` và `DB_TEST_PASSWORD` để chạy bộ kiểm thử tích hợp trên database `HSF302_Foundation_Test`.
