# Giao dịch và khóa SQL Server

**Mission 07 · Phiên bản 0.1**

**DRAFT — FOR TEAM REVIEW**

[Mục lục](README.md) · [Ràng buộc](CONSTRAINTS.md) · [Chỉ mục](INDEXES.md)

## Giao thức khóa

Dùng một transaction cục bộ ở READ COMMITTED với các lượt đọc khóa tường minh trên bản ghi cha bằng PK. Với tài nguyên cần tuần tự hóa, thiết kế dùng `UPDLOCK` và `HOLDLOCK` trên lookup một khóa hiện hữu, giữ khóa đến commit hoặc rollback. Thao tác kiểm và ghi đi trên cùng connection. Kiểm SQL do driver hoặc ORM phát ra, thứ tự flush, và hành vi khóa trong cấu hình engine thực tế. Các lookup khóa một PK theo thứ tự dưới đây. Việc truyền danh sách có ORDER BY không đủ để chứng minh thứ tự SQL Server lấy khóa. Khóa trang/bảng, khóa ngầm FK/chỉ mục và deadlock vẫn có thể xảy ra. Không dùng `NOLOCK`, replica hoặc kết quả cache ở bước kiểm quyết định.

| Thứ tự | Bản ghi gốc hoặc phạm vi | Điều phối |
| --- | --- | --- |
| 1 | Branch theo branch_id | Khi cần xác thực giờ hoạt động/biểu giá hoặc đổi cấu hình, giữ shared lock theo PK trong transaction đọc cấu hình có ảnh hưởng. Writer cấu hình lấy exclusive cùng khóa ngay từ đầu. Cùng chuẩn cho thay đổi phạm vi chi nhánh ảnh hưởng lịch. Luồng chỉ xử lý tiền độc lập có thể bỏ qua. |
| 2 | Court theo court_id | Khóa toàn bộ sân dự định kiểm và ghi, gồm hợp sân cũ và mới khi thay. Ghi Maintenance và lịch Tournament cũng lấy khóa sân. |
| 3 | Coach theo coach_id | Khóa lượt thuê, thay lịch rảnh, tắt HLV và giải phóng giữ. Luồng liên quan cả hai lấy Court trước Coach. |
| 4 | Tournament theo tournament_id | Gốc điều phối đội, sức chứa, lịch đội/người, kết quả và tiến vòng. Nếu thao tác dùng sân, khóa sân trước. Ghi con theo khóa ghép tăng dần trong phạm vi Tournament. |
| 5 | Recurring Series rồi Booking | Theo series_id rồi booking_id tăng dần. Khóa series khi sinh hoặc sửa các buổi. Đọc lại occurrence, các Allocation/lượt HLV liên quan và các bản ghi Booking theo khóa chính. |
| 6 | Order rồi Payment Attempt và Financial Transaction đã có | Theo order_id rồi payment_attempt_id rồi financial_transaction_id tăng dần. Dùng Order làm khóa gốc cho trần hoàn, trạng thái/lần thử, khoản thu và các cập nhật Order Item. |
| 7 | Account rồi Voucher | Theo account_id rồi voucher_id tăng dần. Đồng bộ thay đổi khóa/quyền của Account với kiểm quyền thao tác. Account Customer là gốc cho số dư/đổi điểm. Voucher là gốc của lượt giữ/dùng/khôi phục. Khi cấp voucher mới, chưa có dòng cha cần khóa. |

Trong cùng loại dùng ID số tăng dần. Với khóa ghép, dùng thứ tự từ điển theo các thành phần của PK. Thu thập sơ bộ tập ID từ các lượt đọc ngắn, không giữ khóa ứng dụng qua bước đó. Khóa đúng tập gốc; đọc lại quan hệ, quyền, trạng thái và khoảng thời gian từ SQL Server. Nếu phát hiện phải bổ sung một khóa ngoài tập đã lấy, rollback và xác định lại tập theo thứ tự. Tác vụ nền nhiều bản ghi cũng theo giao thức này, ưu tiên xử lý một đơn vị nghiệp vụ mỗi transaction. Cấp ID/bản ghi mới trong transaction tuân theo khóa cha hiện hữu. Kiểm cả các đường admin, batch và ORM cascade để không ghi ngoài giao thức.

Sau khi đã lấy khóa, dùng một mốc UTC của database cho lần quyết định, làm rõ ngưỡng `hold_expires_at > now_utc` còn hiệu lực. Khoảng dùng dạng nửa mở `[start,end)`, giao nhau khi `existing_start < new_end AND existing_end > new_start`. Court Allocation hiệu lực gồm `allocated`, `in_use`, và `held` có hạn còn hiệu lực. Coach tương tự cho lượt `confirmed` và `held` chưa hết hạn. Hàng đã hết hạn nhưng job chưa chạy không còn cản lịch. Callback không được tái chiếm suất đó. Khoảng của đội và người chơi kiểm dưới Tournament cùng với lịch sân. Các dạng trả sân/HLV hoặc đổi khả dụng cũng dùng cùng điểm khóa.

## Ranh giới giao dịch

Khi tạo giữ online, lấy `created_at` từ đồng hồ UTC của database sau khi khóa. Tính hạn chung là mốc sớm hơn giữa `created_at + 15 phút` và `start_at` (cột `booking.starts_at`). Từ chối nếu hạn không còn ở tương lai. Lưu cùng hạn vào phân bổ sân và lượt HLV. Voucher và các tài nguyên liên quan dùng hạn chung của Booking. Mốc tạo chỉ dùng để tính trong transaction. Các lần gửi lại dùng hạn đã lưu.

| Luồng | Trong transaction được bảo vệ | Ngoài transaction hoặc khi thất bại |
| --- | --- | --- |
| Booking online/tại sân và đặt lặp | Sau khi khóa toàn bộ Court/Coach cần dùng, kiểm lịch đã lưu và xung đột giữa mọi occurrence trong cùng yêu cầu, gồm các khoảng sân/HLV đã chọn trong lượt này. Khi đủ tài nguyên, ghi occurrence, Booking, lịch sân/HLV, snapshot, Order chính và voucher phù hợp. Giữ định danh gốc. | Nếu buổi chồng nhau, thiếu suất hoặc lỗi ghi, rollback toàn bộ lượt xác nhận chuỗi. Chờ xác nhận hoặc trao đổi cổng ở ngoài. |
| Reschedule, hủy, no-show, check-in/out | Khóa hợp tài nguyên trước và sau, khóa Booking/Order liên quan, kiểm trạng thái và quyền, đặt suất mới trước khi giải phóng cũ trong cùng transaction. Ghi lịch sử. | Thất bại giữ lịch cũ. Kết thúc Order theo FIND-REQ-014 còn mở, giữ vòng đời và bằng chứng riêng. |
| Maintenance, đóng sân, sửa giờ, Tournament và Coach | Khóa cùng Court/Coach từ luồng đặt. Kiểm tất cả phân bổ hiệu lực có thể bị tác động, gồm giữ online. Xếp trận còn khóa Tournament và kiểm đội/người. Bảo toàn lịch đã có khi báo xung đột. | Không tự ghi đè lượt đang hiệu lực. Hủy/điều phối lại dùng luồng được phép. |
| Tạo yêu cầu thu | Khóa Order, kiểm lần thử đã tồn tại theo request reference hoặc đang chờ, tạo lần thử và commit. Khi cần giữ voucher/lịch, lấy các khóa tương ứng theo thứ tự chung. | Gọi, chờ và vấn tin cổng ngoài transaction. Sau lỗi cục bộ, đối chiếu theo khóa yêu cầu trước khi gửi lại, giữ nguyên nguyên tắc chỉ thử lại sau thất bại xác minh được. |
| Callback thu và hold expiration | Hai luồng dùng cùng thứ tự khóa Court, Coach, Booking, Order, các bản ghi tiền và Voucher liên quan. Sau khóa, đọc lại Booking, toàn bộ phân bổ/lượt HLV, đủ số sân, hạn giữ chung và lần thử. Với Booking online chỉ xác nhận khi Booking và mọi tài nguyên yêu cầu vẫn đang giữ, cùng hạn và còn hiệu lực, receipt đã xác minh đúng Order, cùng đơn vị, tiền bằng `amount_due` và chưa có thu hợp lệ. Ghi `order_collection`, xác nhận Booking, chuyển mọi Court Allocation `held → allocated`, Coach Reservation `held → confirmed` và voucher áp dụng sang đã dùng trong cùng commit. Job chỉ giải phóng lượt còn giữ đã tới hạn. | Lỗi ở bất kỳ bước nào rollback toàn bộ bước ghi thu/xác nhận. Xác minh cổng ngoài transaction. Tiền muộn, sai tham chiếu, thiếu/dư hoặc thu lần hai giữ bằng chứng đối soát theo OQ-012 / FIND-REQ-015. Không tự khôi phục Booking hết hạn. |
| Hoàn tiền | Duyệt, lưu dự định và kiểm trần dưới khóa Order, gồm khoản đã hoàn/đang xử lý. Ghi kết quả idempotent theo chứng cứ đã xác minh và liên kết khoản thu gốc. Tác động điểm/voucher đủ điều kiện ghi một lần dưới Account/Voucher theo thứ tự chung. | Thực hiện hoặc vấn tin cổng ngoài transaction. Nếu rollback sau khi cổng đã trả tiền, đối soát rồi ghi kết quả, không gửi tiền lại chỉ vì rollback. |
| Cộng/điều chỉnh điểm và đổi/giữ voucher | Kiểm chủ Customer và điều kiện nguồn. Với đổi điểm, khóa Account Customer rồi tra `(customer_account_id, redemption_request_id)` trước khi kiểm số dư hay cấu hình ưu đãi hiện tại. Nội dung nghiệp vụ của yêu cầu đổi hiện là `voucher_offer_id`. Cùng khóa và cùng nội dung trả voucher đã cấp kể cả khi ưu đãi thay đổi hoặc voucher đã dùng/hết hạn. Cùng khóa khác nội dung bị từ chối. Nếu chưa có, kiểm đủ điểm và ghi bút toán trừ cùng voucher trong một transaction. Khóa Order và Voucher khi tranh lượt giữ/dùng. | Bên gửi dùng lại request ID cho cùng yêu cầu. Từ chối ID thiếu/sai định dạng. Lỗi ghi voucher rollback cả bút toán đổi. Giữ nguyên các ngoại lệ hoàn chưa chốt. |
| Đội và kết quả Tournament | Khóa gốc Tournament, kiểm quyền và tư cách Account, sức chứa và hai người khác nhau. Lưu team/member cùng commit. Khi ghi điểm, cập nhật revision hiện hành và đích tiến vòng cùng transaction. | Rollback khi trùng thành viên, xung đột hoặc sửa làm ghi đè trận đã đấu. |
| OTP / khóa Account | Kiểm hạn và số lần theo dữ liệu mới nhất. Khi có Account, khóa Account trước dòng verification. Với đăng ký chưa có Account, dùng cập nhật nguyên tử dòng OTP để chống tiêu thụ lại và khóa duy nhất cho liên hệ. | Mọi gửi email ngoài transaction. Kiểm đua giữa resend, consume và khóa tài khoản. Thông số gửi/thử theo OQ-001. |

Gặp deadlock 1205 thì rollback và thử lại có giới hạn bằng transaction mới cho thao tác nội bộ có khóa idempotency, đọc lại toàn bộ trạng thái. Phản hồi xung đột nghiệp vụ rõ ràng, không biến lỗi dữ liệu thành retry tự động. Nếu một tác động nhà cung cấp đã xảy ra hoặc chưa rõ kết quả, chuyển sang xác minh/đối soát trước khi thực hiện lại. Không giữ database transaction trong lúc chờ I/O bên ngoài.

## Kiểm thử bắt buộc trong Mission 08

Dùng SQL Server thực tế với ít nhất hai connection độc lập, đọc trạng thái sau commit từ connection thứ ba khi cần. Ghi thứ tự và thời điểm từng session, isolation, tùy chọn RCSI, deadlock graph nếu có, kết quả rollback và dữ liệu còn lại. Toàn bộ dưới đây là **NOT_RUN** trong Mission 07.

| ID | Kiểm thử runtime | Kết quả cần quan sát |
| --- | --- | --- |
| RT-01 | Xác nhận engine, compatibility 160 và settings/collation. Áp schema vào DB trống dùng cho test và đọc system catalog. | Đúng 36 PK, 72 FK, 87 CHECK, 12 UQ, 13 UX, 17 IX và FK được tin cậy. FK vòng dùng UQ hợp lệ. Không cascade xóa lịch sử. |
| RT-02 | Thử role/branch/phone và tổ hợp chủ thể Allocation qua nhiều mẫu NULL. Thử FK ghép khác Tournament và FK thiếu đích. | Sai đúng theo ràng buộc, walk-in và FK tùy chọn hợp lệ vẫn ghi được. |
| RT-03 | Hai giao dịch giành sân cuối, Booking tranh Maintenance/Tournament/online hold, trường hợp giờ liền kề. | Tối đa một bên ghi khoảng xung đột, hai khoảng liền kề hợp lệ. Hold quá hạn bị loại. |
| RT-04 | Gửi chuỗi có hai occurrence chồng nhau dù lịch đã lưu trống. Kiểm cả sân và HLV đã chọn trong cùng lượt. Ép lỗi ở buổi cuối của chuỗi hợp lệ và chạy đổi lịch đồng thời với đặt tài nguyên cũ/mới. | Từ chối chuỗi chồng nhau. Lỗi ghi rollback cả lượt tạo, gồm occurrence mới, Booking, lịch sân/HLV, snapshot và Order. Lịch cũ còn nếu reschedule lỗi. |
| RT-05 | Tạo hold khi giờ chơi cách hơn 15 phút và khi giờ chơi đến sớm hơn. Chạy callback trước, đúng và sau hạn hoặc cùng job hết hạn. Ép lỗi giữa các bước ghi và cho yêu cầu khác tranh sân/HLV sau hạn cũ. Chèn độ trễ tại cổng. | Cả sân và HLV dùng mốc sớm hơn. Callback hợp lệ xác nhận toàn bộ tài nguyên và ghi thu cùng commit. Lỗi ghi rollback toàn bộ. Callback muộn chỉ đối soát. Tài nguyên đã xác nhận vẫn chiếm lịch sau hạn cũ. Không giữ transaction chờ cổng. |
| RT-06 | Hai receipt cùng Order, sai đơn vị/tiền/tham chiếu, khác Order, và callback lặp, kiểm lần thử. | Chỉ một khoản thu hợp lệ. Bằng chứng sai hoặc muộn còn đủ. Không thực hiện thanh toán ngoài lần hai do retry. |
| RT-07 | Hai lượt hoàn tranh trần, ép rollback sau khi cổng đã thực hiện. | Không ghi hoàn vượt trần hoặc mất thu gốc. Khi kết quả mơ hồ, đối soát trước lần gửi mới. |
| RT-08 | Tranh cùng voucher giữa hai Order và hai voucher trên một Order, giữ rồi hết hạn/callback/hoàn. | Tối đa một lượt hiệu lực mỗi chiều, giữ lịch sử. Không khôi phục sai nguồn hoặc chủ. |
| RT-09 | Gửi lại cùng request ID và cùng ưu đãi sau commit hoặc từ hai phiên đồng thời. Dùng lại ID với ưu đãi khác. Kiểm cộng điểm Order độc lập lặp, sai Customer, hai yêu cầu khác ID tranh số dư và lỗi sau trừ trước cấp. | Cùng yêu cầu nhận cùng voucher, chỉ một lần trừ. Khác nội dung bị từ chối. Chỉ một lần cộng theo nguồn, sai chủ bị từ chối và lỗi ghi rollback bút toán đổi. |
| RT-10 | Xác nhận hai lần chuỗi có nhiều ngày/khung, hủy và đổi lịch buổi. | Duy nhất theo định danh gốc, không sinh lại buổi đã hủy, lịch sử giá còn. |
| RT-11 | Hai đội tranh player/suất; xếp trùng sân, đội, người; tiến vòng lặp và sửa sau khi trận sau đã đấu. | Luôn đủ hai Customer cho đội hợp lệ, không vượt sức chứa, không trùng lịch hoặc đẩy đội hai lần. |
| RT-12 | Vai trò/chi nhánh ngoài quyền; khóa tài khoản có session; OTP dùng lặp hoặc song song; JPA round-trip khóa ghép, Unicode, UTC, tiền, status, và ép deadlock. | Quyền và phiên bị chặn đúng, OTP một lần, SQL/kiểu/khóa phù hợp, retry không tạo tác động lặp. |
| RT-13 | Kéo dài thời điểm tạo Booking cạnh thay đổi biểu giá/giờ hoạt động và cấu hình. So sánh giá lịch sử và mới. | Không có hai giá hiệu lực cho một block hoặc Booking lọt qua giờ bất hợp lệ. Snapshot và số tiền đã chốt được giữ. |

[Microsoft Learn · Table hints](https://learn.microsoft.com/en-us/sql/t-sql/queries/hints-transact-sql-table?view=sql-server-ver16)
