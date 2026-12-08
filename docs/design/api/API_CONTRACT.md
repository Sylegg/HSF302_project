# API, form DTO và validation

**DRAFT — FOR TEAM REVIEW** · Baseline `b4b429a`

[MVC routes](MVC_ROUTES.md) · [Service contracts](SERVICE_CONTRACTS.md) · [PDM](../data-models/pdm/PHYSICAL_SCHEMA.md)

## Kiểu dữ liệu và bảo mật

- ID vật lý `BIGINT` đi qua URL/form/JSON dưới dạng chuỗi số thập phân dương, kiểm giới hạn signed 64 bit rồi đổi sang `Long`. `teamNo`, `matchNo`, số lượng sân là số nguyên dương. Ngày `YYYY-MM-DD`, giờ địa phương `HH:mm` theo `Asia/Ho_Chi_Minh`, mốc tuyệt đối ISO 8601 UTC với `Z`. Khoảng lịch là `[start,end)`.
- Tiền trong JSON và form là chuỗi thập phân, đọc bằng `BigDecimal` khả năng lưu `DECIMAL(19,4)`, kèm mã tiền khi có tiền. Số lẻ và làm tròn theo chính sách được duyệt. Giá và `amountDue` do server tính, giữ snapshot sau chốt. Chỉ giá cấu hình do người có quyền hoặc số tiền quan sát khi ghi chứng cứ thu/hoàn được gửi trong form phù hợp.
- Session do Spring Security quản lý. Cookie session `HttpOnly`, `Secure` trên HTTPS và `SameSite` phù hợp luồng điều hướng. Đổi session ID khi đăng nhập, hủy session khi đăng xuất. Trên request cần xác thực, kiểm tài khoản còn hoạt động và phân công hiện hành phía server. Tài khoản bị khóa hoặc phiên cũ không được tiếp tục thao tác. Không truyền Customer ID, vai trò, trạng thái hoặc Branch được cấp quyền từ client để làm dữ liệu xác thực.
- CSRF trên mọi thao tác ghi từ trình duyệt, kể cả biểu mẫu login/logout và các request AJAX dùng session nếu bổ sung. Thymeleaf gửi token trong form. JSON cùng origin. Callback có matcher riêng đúng phương thức và route khi bật adapter, xác thực theo hợp đồng nhà cung cấp, không dùng cookie session. Giữ route khác dưới chính sách CSRF mặc định. [Spring Security · CSRF](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html)
- OTP email một lần, có hạn và giới hạn thử/gửi theo OQ-001. Ngữ cảnh challenge lưu phía server và gắn purpose, target và session. Recovery phản hồi trung tính dù email tồn tại hay không. Không trả hoặc ghi log OTP, mật khẩu, token, nội dung ký hoặc bằng chứng ngân hàng nhạy cảm. Chỉ redirect tới route nội bộ hợp lệ hoặc URL thanh toán do adapter xác minh theo cấu hình.

## JSON cho giao diện

| Endpoint | Request và quyền | Response 200 |
| --- | --- | --- |
| `GET /api/branches/{branchId}/availability` | `AvailabilityQuery {courtTypeId, date, startTime, endTime, courtCount, coachSlot?}`. Customer hoặc Staff/Admin trong phạm vi. `coachSlot` có thể gửi qua các query field `coachId, coachStartTime, coachEndTime`, đủ cả ba hoặc cùng vắng. | `AvailabilityView {branchId, courtTypeId, available, availableCourtCount, quote?, coachAvailable?, checkedAt}`. `QuoteView {courtFee, coachFee?, total, currency}`. `available=false` nếu lịch không đủ. Kết quả là ảnh chụp thời điểm đọc, không giữ chỗ và không trả mã sân. |
| `GET /api/orders/{orderId}/payment-status` | Chủ Order. Lấy ID từ URL và quyền từ session. UI vận hành đọc trạng thái qua MVC. | `PaymentStatusView {orderId, orderStatus, collectionStatus, attemptStatus?, bookingStatus?, holdExpiresAt?}`. `collectionStatus` dẫn xuất từ khoản thu hợp lệ, `uncollected` hoặc `collected`. `attemptStatus` theo PDM. Không trả tham chiếu cổng hoặc chứng cứ nội bộ. `Cache-Control: no-store`. |

Với yêu cầu thiếu/malformed trả 400. Yêu cầu có cú pháp đúng nhưng sai quan hệ trường, khung giờ, thời lượng hoặc phạm vi ngày trả 422. Tải lại availability không giữ chỗ. Khi gửi form Booking phải kiểm lại giá và tài nguyên trong transaction. Payment status chỉ đọc dữ liệu đã lưu, không gọi gateway hoặc đổi trạng thái.

## Callback thanh toán

`POST /integrations/payments/{provider}/callback` chỉ bật cho adapter đã cấu hình và được duyệt. `{provider}` chọn từ danh sách cấu hình phía server. Adapter tiếp nhận body gốc với giới hạn kích thước và headers theo hợp đồng, kiểm chữ ký/xác thực và phạm vi tham chiếu trước khi chuẩn hóa. Wire DTO, replay window nếu nhà cung cấp yêu cầu, HTTP acknowledgement và quy tắc retry phía cổng để trạng thái `NEEDS_CLARIFICATION` cho tới khi duyệt provider.

`VerifiedPaymentNotice {providerScope, eventReference?, externalTransactionReference?, attemptReference?, outcome, observedAmount?, currency?, occurredAt?, evidenceRef}` là DTO **nội bộ** từ adapter. Nếu chưa đủ dữ liệu xác thực, không tạo DTO verified hoặc ghi tác động tài chính. Payment service đối chiếu lần thử/Order với nguồn đáng tin, không lấy Order do browser quay về làm căn cứ. Kết quả nội bộ `applied`, `duplicate`, `reconciliation_required` hoặc lỗi tạm thời để adapter ánh xạ. Chỉ acknowledge kết quả đã commit hoặc lần lặp đã được đối chiếu. Callback đến muộn lưu bằng chứng và chuyển đối soát, không tự xác nhận lại Booking hoặc chiếm lại voucher. Redirect trình duyệt về trang payment chỉ là điều hướng.

## Form DTO dùng chung

Dấu `?` là tùy chọn. ID trong URL không lặp trong body. Với chi nhánh lấy từ route, bỏ `branchId` trong form. Giá trị chưa chốt dùng chính sách tập trung của module. Từ chối field bị cấm trong JSON, giới hạn field binding trong HTML.

Tên và tiêu đề không được rỗng, tối đa 160 ký tự. Email tối đa 254, điện thoại tối đa 32, lý do/mô tả tối đa 1.000 và tham chiếu chứng cứ tối đa 500 ký tự theo cột đích PDM. Kiểm độ dài sau chuẩn hóa. Giá trị trạng thái cấu hình dùng đúng miền CHECK của bảng đích, không bind trực tiếp entity.

| Nhóm | DTO và validation |
| --- | --- |
| Tài khoản | `LoginForm{identifier,password}` với Customer dùng số điện thoại chuẩn hóa. Định danh Staff/Admin theo cấu hình được duyệt. `RegisterForm{phone,email,password,passwordConfirmation}`; `OtpForm{code}`; `ResetRequestForm{email}`; `ResetForm{code,newPassword,passwordConfirmation}`. Kiểm OTP/khôi phục theo challenge của session, giới hạn độ dài và mật khẩu theo chính sách. `StaffForm{branchId,phone?,email?,initialPassword}`, `StaffBranchForm{branchId}`, `AccountEditForm{phone?,email?}`. Role Staff do server gán. Đổi email không mang dấu xác minh cũ sang địa chỉ mới. |
| Sân và giá | `BranchForm{name,operatingStatus}`; `HoursForm{slots:[{isoWeekday,openTime,closeTime}]}` với thứ 1–7, start trước end, không qua đêm hoặc chồng giờ. `CourtTypeForm{name,description?}`; `CourtForm{courtTypeId,courtCode,courtStatus}`; `PriceForm{courtTypeId,dayGroup,startTime,endTime,effectiveFrom,effectiveUntil?,blockPrice}`. Kiểm giờ và giá theo block 30 phút, hiệu lực không chồng. `MaintenanceForm{courtIds,date,startTime,endTime,reason}` có sân thuộc Branch, kiểm chồng lịch dưới khóa. |
| Booking | `BookingForm{branchId,courtTypeId,date,startTime,endTime,courtCount,collectionMode,bookingRequestId,coachSlot?}`; `CoachSlotForm{coachId,startTime,endTime}`. `WalkInForm` gồm các trường lịch của Booking, bỏ Branch và collectionMode, thêm `contactName,contactPhone`, không yêu cầu Account. `collectionMode` chỉ `online` hoặc `at_venue`. `bookingRequestId` là UUID của cùng lần gửi, giữ nguyên khi gửi lại, chờ chốt cách lưu bền theo UC-009 trước khi bật tạo Booking. Khách chọn loại và số sân, không gửi Court ID. Kiểm block 30 phút, tối thiểu 60 phút, giờ mở cửa, cửa sổ đặt trước và HLV nằm trong khoảng Booking. `RescheduleForm{date,startTime,endTime}`; `CancelForm{reason?}`; `ReplaceCourtForm{currentCourtId,replacementCourtId}` dành riêng vận hành, xác minh cùng chi nhánh và đủ điều kiện. |
| Đặt lặp | `RecurringForm{branchId,courtTypeId,courtCount,periodStart,periodEnd,weeklySlots:[{isoWeekday,startTime,endTime}]}`. `RecurringConfirmForm{choices:[{originalDate,originalStartTime,originalEndTime,action,replacement?}]}`. Chỉ gửi buổi loại hoặc đổi, action là `omit` hoặc `replace`, replacement gồm ngày và khoảng giờ mới. Mỗi lựa chọn khớp đúng một buổi gốc. Service lấy mẫu đã lưu theo `seriesId` ở route và sinh lại ứng viên, kiểm cửa sổ và giới hạn chuỗi theo OQ-005, kiểm chồng lịch toàn lượt. Giá lấy từ server. Luồng chuỗi ban đầu thu từng Order tại sân, online nhiều buổi chờ OQ-006. |
| Order và Service | `ServiceForm{name,kind,unitLabel}` với `kind` là `rental` hoặc `sale`; `OfferingForm{serviceId,unitPrice,availabilityStatus}`; `ServiceItemsForm{items:[{offeringId,quantity}]}` với lượng dương, vợt/nước theo đơn vị chiếc/chai. `StandaloneOrderForm{items,customerId?,guestName?,guestPhone?}` cho nhân viên chọn Customer nếu có. `ReturnForm{quantity}` là số lượng **đã trả lũy kế** dương, không vượt số đã giao; gửi lại cùng giá trị không tăng lần nữa. Kiểm sản phẩm/HLV thuộc đúng Branch, Staff xác nhận khả dụng trước thu. |
| Coach | `CoachForm{name,hourlyPrice,coachStatus}`; `HoursForm` cho khung khả dụng. `CoachSlotForm` gắn Booking cùng Branch, bước 30 phút, tối thiểu 60 phút và không trùng lịch HLV. |
| Payment và Refund | `PaymentAttemptForm{requestReference}` tối đa 200 ký tự và là khóa ổn định cho cùng yêu cầu trên Order. `VenueCollectionForm{requestReference,channel,observedAmount,currency,evidenceRef?}` với `channel` là tiền mặt hoặc chuyển khoản đã xác minh, chuyển khoản phải có căn cứ xác minh. `RefundRequestForm{reason,requestedAmount?}`, số tiền đề nghị nếu có phải dương và trong phần đủ điều kiện. `RefundResultForm{evidenceRef}` đối chiếu nguồn, không nhận trạng thái thành công do người gửi tự khai. Lưu chứng cứ sai/muộn để đối soát theo hợp đồng PDM. |
| Voucher | `RedeemForm{redemptionRequestId,voucherOfferId}` với UUID do bên gửi tạo trước lần đầu và giữ nguyên khi gửi lại. `ApplyVoucherForm{voucherId}` kiểm chủ, hạn, Order chính có phí sân và số tiền phải trả dương. `VoucherOfferForm{title,pointsCost,discountAmount,minOrderAmount,active}` kiểm dương/không âm theo trường. Áp mặc định 30 ngày đã duyệt khi cấp và lưu `expires_at`. Cấu hình số ngày riêng theo ưu đãi cần bổ sung thiết kế lưu trữ trước khi bật, vì PDM hiện không có cột cho giá trị đó. |
| Tournament | `TournamentForm{registrationStart?,registrationEnd?,maxTeams,prizeDescription?}`. Hai mốc đăng ký dùng ISO 8601 UTC, cùng có hoặc cùng vắng và mốc đầu trước mốc cuối. PDM hiện nhận diện giải qua `tournamentId`, chưa có trường tên giải; `TeamForm{teamName?,memberAccountIds}` có đúng hai Customer Account ID khác nhau. `MatchScheduleForm{courtId,date,startTime,endTime}`; `MatchResultForm{winnerTeamNo,score}` bắt buộc đội thắng là đội trong trận, định dạng điểm theo thể lệ được duyệt. |
| Reports | `ReportQuery{fromDate,toDate,granularity,branchId?,bookingStatus?}`, ngày đầu không sau ngày cuối. Hỗ trợ ngày/tháng. Tùy chọn Branch chỉ trên route Admin toàn hệ thống. Giới hạn ngày và phân trang nhất quán với cấu hình truy vấn của ứng dụng. |

## Lỗi ứng dụng

JSON dùng `application/problem+json` với `type, title, status, code, detail?, fieldErrors?`. `fieldErrors` là danh sách `{field, code, message}`, không trả lại giá trị bí mật. HTML dùng lỗi field, trang từ chối hoặc hiển thị thông báo xung đột tại view nguồn. [Spring MVC · Error Responses](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html)

| HTTP | Mã hoặc ngữ cảnh |
| --- | --- |
| 400 | `INVALID_REQUEST` cho JSON/ID/query sai cú pháp hoặc thiếu trường bắt buộc. |
| 401 / 403 / 404 | `AUTH_REQUIRED` cho JSON thiếu phiên hợp lệ. `FORBIDDEN` cho quyền thao tác hoặc CSRF. `NOT_FOUND` cho ID tài nguyên không tồn tại hoặc ngoài phạm vi cần che giấu, áp dụng cùng cách giữa đọc và ghi. |
| 409 | `SCHEDULE_CONFLICT`, `STATE_CONFLICT`, `HOLD_EXPIRED`, `IDEMPOTENCY_CONFLICT` khi cùng khóa khác nội dung. |
| 422 | `VALIDATION_FAILED` cho dữ liệu hợp lệ về cú pháp nhưng sai quy tắc nhập liệu. |
| 429 / 503 | `RATE_LIMITED` cho OTP/khôi phục vượt giới hạn đã duyệt. `TEMPORARILY_UNAVAILABLE` khi lỗi có thể thử lại an toàn; với thu/hoàn chưa rõ kết quả cần đọc trạng thái hoặc đối soát trước. |
