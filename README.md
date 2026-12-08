# Pickleball Court Management System

Dự án môn học HSF302 về quản lý và vận hành sân pickleball.

Nhánh `develop` dùng để tích hợp. Tài liệu yêu cầu và thiết kế được soạn trên `docs/system-design` và đưa vào review qua Pull Request.

## Chạy nền tảng local

Clone repo và chuyển sang nhánh đã chứa Backend Foundation. Để review, dùng ví dụ dưới đây sau khi nhánh feature được xuất bản. Sau khi tích hợp, dùng nhánh tích hợp được nhóm công bố.

```powershell
git clone https://github.com/Sylegg/HSF302_project.git
cd HSF302_project
git switch feature/project-foundation
```

Cần JDK 21 và SQL Server 2019 trở lên (compatibility level từ 150). Maven Wrapper tải Maven 3.9.15 khi chạy lần đầu. Tạo database **trống** `HSF302_Foundation_Dev` và `HSF302_Foundation_Test` trên instance dev/test của bạn. Tài khoản kết nối cần quyền chạy migration và thao tác dữ liệu trong hai database này. Dùng một tên server và cổng JDBC đã kiểm tra, tránh trỏ vào database khác.

Ví dụ PowerShell với Windows Authentication. Đặt DLL `mssql-jdbc_auth-12.10.2.x64.dll` từ bản phân phối Microsoft vào PATH hoặc `java.library.path` trước khi khởi động JVM.

```powershell
$sqlHost = Read-Host 'Hostname SQL Server'
$sqlPort = Read-Host 'Cổng TCP SQL Server'
$env:DB_URL = "jdbc:sqlserver://${sqlHost}:${sqlPort};databaseName=HSF302_Foundation_Dev;integratedSecurity=true;encrypt=true;trustServerCertificate=true"
$env:DB_TEST_URL = "jdbc:sqlserver://${sqlHost}:${sqlPort};databaseName=HSF302_Foundation_Test;integratedSecurity=true;encrypt=true;trustServerCertificate=true"
Remove-Item Env:DB_USER,Env:DB_PASSWORD,Env:DB_TEST_USER,Env:DB_TEST_PASSWORD -ErrorAction SilentlyContinue
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:SERVER_ADDRESS = '127.0.0.1'
$env:SESSION_COOKIE_SECURE = 'false'
$env:DEV_SAMPLE_PASSWORD = Read-Host 'Mật khẩu tài khoản mẫu (ít nhất 12 ký tự)' -MaskInput
.\mvnw.cmd spring-boot:run
```

Nếu Windows Authentication báo *untrusted domain* khi dùng IP loopback, dùng hostname của SQL Server. Với SQL Authentication, bỏ `integratedSecurity=true` và cấp tài khoản/mật khẩu qua biến môi trường tương ứng. Chỉ dùng `trustServerCertificate=true` cho SQL Server local đã xác minh và chỉ tắt cookie Secure khi chạy HTTP loopback. [Microsoft JDBC · Kết nối và xác thực](https://learn.microsoft.com/en-us/sql/connect/jdbc/building-the-connection-url)

Gọi `GET http://127.0.0.1:8080/api/v1/foundation/summary` để kiểm tra JSON `branchCount` đọc từ database. Profile `dev` thêm chi nhánh, sân, lịch, giá, dịch vụ và HLV giả. Nếu có `DEV_SAMPLE_PASSWORD`, ứng dụng tạo ba tài khoản mẫu và lưu bcrypt, không ghi đè tài khoản đã có. Số demo `+12025550100` là Admin, `+12025550101` là Staff, `+12025550102` là Customer. API Foundation nhận JSON với số đã chuẩn hóa khi chạy profile `dev`. Chính sách xác thực sản phẩm còn theo OQ-001. Xem [REST API Contract](docs/design/api/API_CONTRACT.md) cho quy trình lấy CSRF, đăng nhập, kiểm phiên và đăng xuất. Phần đăng ký, OTP và chính sách định danh Staff/Admin ngoài demo thuộc module Account.

## Migration và module

- `src/main/resources/db/migration/` chứa migration nền theo PDM. Flyway chạy trước Hibernate. Hibernate dùng `validate` cho các Entity đã có. Profile dev nạp thêm seed từ `db/devseed/`. Khi cần thay đổi schema, thêm migration mới.
- Các chú thích SQL Server 2022 trong migration V1 và PDM ghi lại baseline thiết kế ban đầu. V2 giữ 36 bảng và bổ sung `booking_request_id`, `booking_request_fingerprint`, một CHECK và một filtered unique index trên `booking` so với PDM xuất bản. ID được gắn với `created_by_account_id` từ server. Walk-in dùng ID nhân viên thao tác. `BookingRequestGuard` chạy trong transaction tạo Booking, trước khóa tài nguyên, và chỉ gọi writer khi chưa có kết quả. Writer phải ghi Booking, Order chính và các phân bổ trong cùng transaction, đồng thời flush nếu dùng JPA trước khi trả Booking ID. Kiểm quyền cả đường tạo mới và gửi lại.
- Package gốc là `vn.edu.hsf302.pickleball`. Năm nhóm tích hợp có thể làm song song theo phạm vi Account/Security, Venue/Pricing/Reports, Booking/Recurring/Coach, Order/Service/Payment/Loyalty, và Tournament. Giữ controller, service và persistence trong package nghiệp vụ. Hạ tầng chung ở `shared`. Xem [hợp đồng module](docs/design/api/SERVICE_CONTRACTS.md).

## Kiểm tra

- Chạy `.\mvnw.cmd verify` (Linux/macOS dùng `sh ./mvnw verify`) để kiểm build, fingerprint và REST/Security.
- Đặt `DB_TEST_URL` cho đúng `HSF302_Foundation_Test`, cùng `DB_TEST_USER` và `DB_TEST_PASSWORD` nếu dùng SQL Authentication. Sau khi dừng backend, trong cùng cửa sổ PowerShell chạy `Remove-Item Env:SPRING_PROFILES_ACTIVE -ErrorAction SilentlyContinue`, rồi chạy `.\mvnw.cmd verify`. Flyway tự áp V1/V2 vào database test và bộ test kiểm đồng thời, gửi lại và rollback cho Booking. Khi thiếu URL, bộ test SQL Server qua JDBC được bỏ qua.
- Sau khi migrate test, chạy `src/test/sql/RT01_schema.sql` và `src/test/sql/constraints.sql` bằng `sqlcmd -b` trên database test. Kiểm catalog và một số ràng buộc RT-02, RT-06, RT-08, RT-09, RT-10. Các luồng xuyên Service còn lại theo [RT-01 đến RT-13](docs/design/data-models/pdm/TRANSACTIONS_AND_LOCKING.md#kiểm-thử-bắt-buộc-trong-mission-08) và cần chạy khi module tương ứng có triển khai.
