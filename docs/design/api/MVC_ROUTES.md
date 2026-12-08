# Routes Spring MVC và Thymeleaf

**LỊCH SỬ · Đã được thay thế trong Mission 09** · Baseline `b4b429a`. Xem [REST API Contract](API_CONTRACT.md) cho triển khai hiện tại.

[API và validation](API_CONTRACT.md) · [Service contracts](SERVICE_CONTRACTS.md) · [Use Cases](../use-cases/README.md#danh-mục-use-case)

## Quy ước

- GET chỉ đọc. POST thay đổi dữ liệu, có CSRF và form DTO với danh sách trường cho phép. POST thành công trả `303 See Other` về trang đích. Đăng nhập và đăng xuất do Spring Security xử lý. Form lỗi trả cùng view và giữ trường an toàn, không điền lại mật khẩu/OTP.
- `Admin` có quyền toàn hệ thống và chọn Branch khi vận hành. `Staff` lấy chi nhánh hiện hành từ Account trên server. `Customer` chỉ truy cập dữ liệu thuộc mình, trừ các thao tác tra cứu và đăng ký giải được cấp quyền. Kiểm quyền lại tại service theo tài nguyên đích và mọi ID liên kết. Ẩn nút chỉ phục vụ giao diện.
- `{branchId}` nằm ở đầu route vận hành. Server đối chiếu Branch từ tài nguyên, không dùng ID trong URL hay form làm bằng chứng phân quyền. Route cá nhân lấy Customer từ session. Tên method dưới đây trỏ đến [service contract](SERVICE_CONTRACTS.md#hợp-đồng-theo-module).
- Với HTML, khách chưa xác thực vào trang login, sai quyền trả 403, tài nguyên thiếu hoặc cần che khỏi truy cập ngoài phạm vi trả 404 theo quy ước API. Xung đột lịch hoặc trạng thái trả 409 và hiển thị hướng tải lại. Các lỗi không làm lộ tài nguyên chi nhánh khác.

## Account và Authentication

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `GET /login`, `POST /login`, `POST /logout` | Guest đăng nhập, người có session đăng xuất | `auth/login`, `LoginForm`, chuyển về trang hợp lệ theo quyền hoặc về login | Security qua `Accounts.authenticate` · UC-002 |
| `GET /register`, `POST /register` | Guest | `auth/register`, `RegisterForm` → trang xác minh | `Accounts.beginRegistration` · UC-001 |
| `GET /register/verify`, `POST /register/verify`, `POST /register/resend` | Guest có ngữ cảnh đăng ký | `auth/verify`, `OtpForm` → login hoặc quay lại bước OTP | `Accounts.verifyRegistration`, `Accounts.resendOtp` · UC-001 |
| `GET /password/reset`, `POST /password/reset`, `GET /password/reset/verify`, `POST /password/reset/verify`, `POST /password/reset/resend` | Guest | `auth/reset-request`, `ResetRequestForm`; `auth/reset-verify`, `ResetForm` → login khi đổi thành công | `Accounts.beginPasswordReset`, `Accounts.resetPassword`, `Accounts.resendOtp` · UC-003 |
| `GET /admin/accounts`, `POST /admin/staff`, `POST /admin/staff/{accountId}/branch` | Admin | `admin/accounts`, `StaffForm`, `StaffBranchForm` → danh sách | `Accounts.listAccounts`, `Accounts.createStaff`, `Accounts.assignStaffBranch` · UC-004 |
| `POST /admin/accounts/{accountId}/profile`, `POST /admin/accounts/{accountId}/lock`, `POST /admin/accounts/{accountId}/unlock` | Admin, mục tiêu Staff hoặc Customer | `AccountEditForm` hoặc xác nhận lock/unlock → danh sách | `Accounts.updateManagedAccount`, `Accounts.setLocked` · UC-004 |

## Branch, Court và Pricing

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `GET /admin/branches`, `POST /admin/branches`, `POST /admin/branches/{branchId}`, `POST /admin/branches/{branchId}/hours` | Admin | `admin/branches`, `BranchForm`, `HoursForm` → chi nhánh | `Venue.listBranches`, `Venue.saveBranch`, `Venue.saveHours` · UC-005 |
| `GET /admin/court-types`, `POST /admin/court-types`, `POST /admin/court-types/{courtTypeId}` | Admin | `admin/court-types`, `CourtTypeForm` → danh sách | `Venue.listCourtTypes`, `Venue.saveCourtType` · UC-006 |
| `GET /admin/branches/{branchId}/courts`, `POST /admin/branches/{branchId}/courts`, `POST /admin/branches/{branchId}/courts/{courtId}` | Admin | `admin/courts`, `CourtForm` → danh sách | `Venue.listCourts`, `Venue.saveCourt` · UC-006 |
| `GET /admin/branches/{branchId}/prices`, `POST /admin/branches/{branchId}/prices`, `POST /admin/branches/{branchId}/prices/{priceId}` | Admin | `admin/prices`, `PriceForm` → biểu giá | `Venue.listPrices`, `Venue.savePrice` · UC-007 |
| `GET /ops/branches/{branchId}/maintenance`, `POST /ops/branches/{branchId}/maintenance` | Staff đúng chi nhánh, Admin | `ops/maintenance`, `MaintenanceForm` → lịch | `Venue.listMaintenance`, `Venue.scheduleMaintenance` · UC-018 |

## Booking và Recurring Booking

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `GET /bookings/new`, `GET /ops/branches/{branchId}/bookings/new` | Customer, hoặc Staff/Admin ở route vận hành | `booking/new`. Chọn Branch để render danh sách HLV đang hoạt động của Branch nếu cần. Widget gọi API khả dụng hoặc tải lại cùng route với bộ lọc | `Booking.quoteAvailability`, `Coaches.listBookableCoaches` · UC-008/024 |
| `POST /bookings`, `POST /ops/branches/{branchId}/bookings` | Customer, hoặc Staff/Admin ở route vận hành | `BookingForm` chọn `online` hoặc `at_venue`, `WalkInForm` dùng `at_venue` do server đặt → chi tiết Booking | `Booking.createCustomerBooking`, `Booking.createWalkIn` · UC-009/011 |
| `GET /bookings`, `GET /bookings/{bookingId}`, `GET /ops/branches/{branchId}/bookings`, `GET /ops/branches/{branchId}/bookings/{bookingId}` | Chủ Booking, hoặc Staff/Admin trong phạm vi | `booking/list`, `booking/detail` | `Booking.listBookings`, `Booking.readBooking` · UC-019 |
| `GET /recurring/new`, `GET /ops/branches/{branchId}/recurring/new`, `POST /recurring/preview`, `POST /ops/branches/{branchId}/recurring/preview` | Customer, hoặc Staff/Admin trong phạm vi | `RecurringForm` → render `booking/recurring-preview`. Preview chỉ đọc, POST để gửi danh sách khung giờ | `Booking.previewSeries` · UC-010 |
| `POST /recurring`, `POST /ops/branches/{branchId}/recurring`, `GET /recurring/{seriesId}`, `GET /ops/branches/{branchId}/recurring/{seriesId}` | Chủ chuỗi, hoặc Staff/Admin trong phạm vi | `RecurringForm` lưu mẫu với trạng thái `requested` → `booking/series`. GET hiển thị mẫu và preview mới khi cần | `Booking.prepareSeries`, `Booking.readSeries`, `Booking.previewSeries` · UC-010 |
| `POST /recurring/{seriesId}/confirm`, `POST /ops/branches/{branchId}/recurring/{seriesId}/confirm` | Chủ chuỗi, hoặc Staff/Admin trong phạm vi | `RecurringConfirmForm` → `booking/series` của cùng series ID | `Booking.confirmSeries` · UC-010 |
| `POST /recurring/{seriesId}/cancel`, `POST /ops/branches/{branchId}/recurring/{seriesId}/cancel` | Chủ chuỗi, hoặc Staff/Admin trong phạm vi | Xác nhận → trang chuỗi. Hủy/đổi một buổi dùng Booking của occurrence | `Booking.cancelSeries` · UC-012 |
| `POST /bookings/{bookingId}/cancel`, `POST /bookings/{bookingId}/reschedule`, `POST /ops/branches/{branchId}/bookings/{bookingId}/cancel`, `POST /ops/branches/{branchId}/bookings/{bookingId}/reschedule` | Chủ Booking, hoặc Staff/Admin trong phạm vi | `CancelForm`, `RescheduleForm` → chi tiết | `Booking.cancelBooking`, `Booking.reschedule` · UC-012/013 |
| `POST /ops/branches/{branchId}/bookings/{bookingId}/{action}` | Staff đúng chi nhánh, Admin | Chỉ `check-in`, `check-out`, `no-show`, `replace-court`. Ba thao tác đầu là xác nhận. Thay sân dùng `ReplaceCourtForm`. | `Booking.checkIn`, `Booking.checkOut`, `Booking.markNoShow`, `Booking.replaceCourt` · UC-014–017 |

## Order, Service và Coach

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `GET /orders/{orderId}`, `GET /ops/branches/{branchId}/orders/{orderId}` | Chủ Order, hoặc Staff/Admin trong phạm vi | `order/detail` hiển thị khoản, lịch sử thu/hoàn và chứng từ giao dịch theo quyền | `Orders.readOrder` · UC-019 |
| `GET /admin/services`, `POST /admin/services`, `POST /admin/services/{serviceId}`, `POST /admin/branches/{branchId}/service-offerings` | Admin | `admin/services`, `ServiceForm`, `OfferingForm` → danh mục | `Orders.listServices`, `Orders.saveService`, `Orders.saveOffering` · UC-020 |
| `POST /orders/{orderId}/service-requests`, `POST /ops/branches/{branchId}/orders/{orderId}/items`, `POST /ops/branches/{branchId}/orders` | Chủ Order gửi yêu cầu của mình, Staff/Admin ghi tại sân trong phạm vi | `ServiceItemsForm`, `StandaloneOrderForm` → Order hiện tại hoặc Order mới theo điều kiện | `Orders.requestServices`, `Orders.addVenueServices`, `Orders.createStandalone` · UC-021 |
| `POST /ops/branches/{branchId}/orders/{orderId}/items/{itemId}/{action}` | Staff đúng chi nhánh, Admin | Chỉ `confirm-availability`, `fulfill`, `return`. Trả vợt dùng `ReturnForm` → Order | `Orders.confirmAvailability`, `Orders.fulfillItem`, `Orders.returnRental` · UC-021/022 |
| `GET /admin/branches/{branchId}/coaches`, `POST /admin/branches/{branchId}/coaches`, `POST /admin/branches/{branchId}/coaches/{coachId}`, `GET /ops/branches/{branchId}/coaches`, `POST /ops/branches/{branchId}/coaches/{coachId}/availability` | Admin quản lý hồ sơ. Staff đúng chi nhánh có quyền lịch hoặc Admin quản lý khả dụng | `coach/list`, `CoachForm`, `HoursForm` → lịch HLV | `Coaches.listCoaches`, `Coaches.saveCoach`, `Coaches.saveAvailability` · UC-023 |
| `POST /bookings/{bookingId}/coach`, `POST /ops/branches/{branchId}/bookings/{bookingId}/coach` | Chủ Booking, hoặc Staff/Admin trong phạm vi | `CoachSlotForm` → Booking. Đặt cùng sân dùng `BookingForm`; khoản HLV sau thu theo quy tắc Order bổ sung | `Booking.reserveCoach` · UC-024 |

## Payment, Refund, Loyalty và Voucher

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `POST /orders/{orderId}/payment-attempts`, `GET /orders/{orderId}/payment` | Chủ Order | `PaymentAttemptForm` → trang thanh toán hoặc URL của adapter được phép. GET chỉ đọc trạng thái đã lưu | `Payments.startOnline`, `Payments.readStatus` · UC-025 |
| `POST /ops/branches/{branchId}/orders/{orderId}/collections` | Staff đúng chi nhánh, Admin | `VenueCollectionForm` → Order và kết quả thu | `Payments.recordVenueCollection` · UC-026 |
| `GET /admin/reconciliation`, `POST /admin/reconciliation/{transactionId}/recheck` | Admin | `payment/reconciliation` → dòng đối soát | `Payments.listReconciliation`, `Payments.recheck` · UC-027 |
| `GET /admin/refunds`, `POST /admin/orders/{orderId}/refunds`, `POST /admin/refunds/{refundId}/approve`, `POST /admin/refunds/{refundId}/record-result` | Admin | `payment/refunds`, `RefundRequestForm`, `RefundResultForm` → trạng thái hoàn | `Payments.listRefunds`, `Payments.requestRefund`, `Payments.approveRefund`, `Payments.recordRefundResult` · UC-028 |
| `GET /loyalty`, `POST /loyalty/redemptions`, `GET /admin/voucher-offers`, `POST /admin/voucher-offers`, `POST /admin/voucher-offers/{voucherOfferId}` | Customer xem/đổi của mình. Admin quản lý ưu đãi | `loyalty/summary`, `RedeemForm` → voucher. `admin/voucher-offers`, `VoucherOfferForm` → danh sách | `Loyalty.readLoyalty`, `Loyalty.redeem`, `Loyalty.listOffers`, `Loyalty.saveOffer` · UC-029/030 |
| `POST /orders/{orderId}/voucher`, `POST /ops/branches/{branchId}/orders/{orderId}/voucher` | Chủ Order hoặc người vận hành trong phạm vi, voucher phải thuộc Customer của Order | `ApplyVoucherForm` → Order. Chỉ giữ trong luồng chờ thu đủ điều kiện, phần tại sân còn theo OQ-011 | `Orders.applyVoucher` · UC-031 |

## Tournament, Dashboard và Reports

| Method và route | Quyền | Form / view hoặc đích sau gửi | Service / nguồn |
| --- | --- | --- | --- |
| `GET /tournaments`, `GET /tournaments/{tournamentId}`, `POST /tournaments/{tournamentId}/teams` | Customer. Xem thông tin đã công bố, xem kết quả đăng ký của mình | `tournament/list`, `tournament/detail`, `TeamForm` → giải | `Tournaments.listPublished`, `Tournaments.readPublished`, `Tournaments.registerTeam` · UC-032/033 |
| `GET /admin/branches/{branchId}/tournaments`, `POST /admin/branches/{branchId}/tournaments`, `POST /admin/branches/{branchId}/tournaments/{tournamentId}`, `POST /admin/branches/{branchId}/tournaments/{tournamentId}/publish` | Admin | `admin/tournaments`, `TournamentForm` → trang quản lý | `Tournaments.listManaged`, `Tournaments.saveTournament`, `Tournaments.publishTournament` · UC-032 |
| `GET /ops/branches/{branchId}/tournaments/{tournamentId}`, `POST /ops/branches/{branchId}/tournaments/{tournamentId}/close-registration`, `POST /ops/branches/{branchId}/tournaments/{tournamentId}/bracket`, `POST /ops/branches/{branchId}/tournaments/{tournamentId}/matches/{matchNo}/schedule`, `POST /ops/branches/{branchId}/tournaments/{tournamentId}/matches/{matchNo}/result` | Staff đúng chi nhánh, Admin | `tournament/manage`, Xác nhận đóng đăng ký/xếp nhánh hoặc gửi `MatchScheduleForm`, `MatchResultForm` → lịch hoặc kết quả | `Tournaments.readManaged`, `Tournaments.closeRegistration`, `Tournaments.buildBracket`, `Tournaments.scheduleMatch`, `Tournaments.recordResult` · UC-034/035 |
| `GET /ops/branches/{branchId}/dashboard`, `GET /ops/branches/{branchId}/reports`, `GET /admin/reports` | Staff đúng chi nhánh, Admin. Route cuối chỉ Admin | `report/dashboard`, `report/list`. Dùng bộ lọc `ReportQuery` | `Reports.readDashboard`, `Reports.readReport` · UC-037 |
| `GET /rules` | Công khai | `rules/index` là nội dung tĩnh, nguồn và ấn bản theo OQ-014 | UC-036 |
