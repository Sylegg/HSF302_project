# Đặc tả Use Case

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW
**Nguồn nghiệp vụ** `bc6fce121ca7d657980e228a041c6765d2822568`

[Danh mục và sơ đồ](README.md) · [Ma trận truy vết](TRACEABILITY.md) · [Vòng đời](../../requirements/12_BUSINESS_LIFECYCLES.md)

Mỗi mục mô tả một mục tiêu. Tác nhân có nhiều vai trò thực hiện trong quyền tương ứng. Chi tiết phụ thuộc OQ hoặc finding chỉ áp dụng khi được chốt. Những mã được dẫn trong luồng là nơi xử lý tiếp hoặc luồng có liên quan.

## Tài khoản và cấu hình

<a id="uc-001"></a>

### UC-001 · Đăng ký và xác minh tài khoản

- **Mục tiêu** Hoàn tất đăng ký Customer và xác minh địa chỉ email.
- **Tác nhân chính** Guest.
- **Tác nhân hỗ trợ** Dịch vụ email.
- **Tiền điều kiện** Guest có số điện thoại, mật khẩu và email có thể nhận OTP.
- **Kích hoạt** Guest chọn đăng ký.

**Luồng thành công**

1. Nhập dữ liệu đăng ký theo quy tắc hiện hành.
2. Hệ thống gửi OTP đến email đã cung cấp.
3. Guest nhập OTP và hệ thống xác minh email, hoàn tất đăng ký theo điều kiện đã duyệt.

- **Luồng thay thế** Nếu cần nhập lại dữ liệu, giữ phần hồ sơ hợp lệ theo chính sách xác thực đã duyệt.
- **Ngoại lệ** OTP không hợp lệ hoặc xác minh chưa thành công thì không ghi email đã xác minh.
- **Hậu điều kiện** Tạo tài khoản Customer theo điều kiện đã duyệt và ghi kết quả xác minh. Email OTP không xác minh quyền sở hữu số điện thoại.
- **Truy vết** FR-AUTH-001 · BR-036 · WF-001 · AC-001 · DEC-013.
- **Phụ thuộc cần theo dõi** OQ-001.

<a id="uc-002"></a>

### UC-002 · Đăng nhập

- **Mục tiêu** Truy cập chức năng được cấp cho tài khoản hợp lệ.
- **Tác nhân chính** Guest.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Người dùng chưa xác thực và có tài khoản.
- **Kích hoạt** Người dùng gửi thông tin đăng nhập.

**Luồng thành công**

1. Customer nhập số điện thoại và mật khẩu.
2. Hệ thống kiểm tra thông tin, trạng thái tài khoản và quyền.
3. Khi hợp lệ, cấp truy cập theo vai trò và phạm vi dữ liệu.

- **Luồng thay thế** Admin chọn chi nhánh khi bắt đầu thao tác vận hành; thông tin đăng nhập riêng của Staff/Admin làm theo cấu hình đã duyệt.
- **Ngoại lệ** Từ chối thông tin sai hoặc tài khoản khóa. Booking tương lai của tài khoản bị khóa vẫn theo OQ-001.
- **Hậu điều kiện** Truy cập được giới hạn theo vai trò, chủ thể và chi nhánh.
- **Truy vết** FR-AUTH-001 · BR-001, BR-024, BR-036 · WF-001 · AC-001, AC-033, AC-057 · DEC-013.
- **Phụ thuộc cần theo dõi** OQ-001.

<a id="uc-003"></a>

### UC-003 · Khôi phục mật khẩu

- **Mục tiêu** Lấy lại quyền truy cập bằng email đã xác minh.
- **Tác nhân chính** Guest.
- **Tác nhân hỗ trợ** Dịch vụ email.
- **Tiền điều kiện** Tài khoản có email đã xác minh.
- **Kích hoạt** Guest yêu cầu khôi phục.

**Luồng thành công**

1. Hệ thống dùng OTP gửi về email đã xác minh.
2. Guest hoàn thành bước xác minh.
3. Hệ thống cho đặt mật khẩu mới theo chính sách.

- **Luồng thay thế** Guest có thể bắt đầu lại theo cấu hình giới hạn đã duyệt.
- **Ngoại lệ** OTP sai/hết hạn hoặc chưa có email đã xác minh thì không đổi mật khẩu. Không dùng OTP SMS.
- **Hậu điều kiện** Mật khẩu chỉ đổi khi xác minh thành công. Thu hồi phiên và giới hạn OTP chờ OQ-001.
- **Truy vết** FR-AUTH-001 · BR-036 · WF-001 · AC-001 · DEC-013.
- **Phụ thuộc cần theo dõi** OQ-001.

<a id="uc-004"></a>

### UC-004 · Quản trị tài khoản và phân công

- **Mục tiêu** Quản lý trạng thái tài khoản và phạm vi làm việc của Staff.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin đã xác thực.
- **Kích hoạt** Admin chọn tạo Staff, gán chi nhánh hoặc khóa/mở tài khoản.

**Luồng thành công**

1. Nhập thay đổi.
2. Hệ thống kiểm quyền và Staff thuộc đúng một chi nhánh tại một thời điểm.
3. Lưu và ghi kết quả thao tác.

- **Luồng thay thế** Với Customer, dùng thao tác quản lý hoặc khóa/mở thuộc quyền Admin.
- **Ngoại lệ** Dữ liệu sai hoặc ngoài quyền thì không ghi. Không tự hủy Booking tương lai khi khóa tài khoản.
- **Hậu điều kiện** Trạng thái và phân công được cập nhật, có dấu vết.
- **Truy vết** FR-AUTH-001 · BR-001, BR-024 · WF-001 · AC-042, AC-057 · DEC-013.
- **Phụ thuộc cần theo dõi** OQ-001.

<a id="uc-005"></a>

### UC-005 · Quản lý chi nhánh và giờ hoạt động

- **Mục tiêu** Duy trì thông tin chi nhánh và lịch mở cửa hợp lệ.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin đã xác thực và chọn chi nhánh khi cấu hình giờ.
- **Kích hoạt** Admin gửi thay đổi.

**Luồng thành công**

1. Nhập thông tin chi nhánh và giờ theo thứ.
2. Hệ thống kiểm tra giờ hợp lệ, lịch và Booking đã xác nhận.
3. Lưu khi không ảnh hưởng lượt đang được bảo vệ.

- **Luồng thay thế** Nếu ảnh hưởng lịch, Admin có thể xem lại giờ hoặc xử lý các lượt theo quy trình đã duyệt.
- **Ngoại lệ** Từ chối thay đổi giờ ảnh hưởng lượt xác nhận đến khi đã giải quyết. Không mở ca qua đêm.
- **Hậu điều kiện** Giờ hợp lệ làm căn cứ tra cứu và đặt giờ; ngày lễ dùng quy tắc bình thường.
- **Truy vết** FR-BRANCH-001 · BR-002, BR-037 · WF-026 · AC-026, AC-045 · DEC-014.
- **Phụ thuộc cần theo dõi** OQ-002 · FIND-REQ-016.

<a id="uc-006"></a>

### UC-006 · Quản lý sân và loại sân

- **Mục tiêu** Duy trì cấu hình sân và loại sân dùng để đặt chỗ.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin đã xác thực, có phạm vi chi nhánh.
- **Kích hoạt** Admin yêu cầu cập nhật sân hoặc loại sân.

**Luồng thành công**

1. Chọn chi nhánh, loại và tình trạng phù hợp.
2. Hệ thống kiểm dữ liệu và các lượt phân sân bị ảnh hưởng.
3. Lưu cấu hình hợp lệ.

- **Luồng thay thế** Nếu sân mất khả dụng, chuyển điều phối sân thay thế hoặc xử lý sự cố theo UC-017.
- **Ngoại lệ** Không để cấu hình ghi đè phân bổ còn hiệu lực.
- **Hậu điều kiện** Danh mục sân hỗ trợ tra cứu và phân sân theo loại.
- **Truy vết** FR-COURT-001 · BR-003, BR-005, BR-017 · WF-004, WF-021 · AC-004, AC-021, AC-048 · DEC-015, DEC-016.
- **Phụ thuộc cần theo dõi** OQ-003, OQ-004 · FIND-REQ-016, FIND-REQ-017.

<a id="uc-007"></a>

### UC-007 · Cấu hình biểu giá sân

- **Mục tiêu** Thiết lập mức giá dùng cho các yêu cầu đặt sân mới.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin có quyền và có chi nhánh, loại sân cần cấu hình.
- **Kích hoạt** Admin gửi giá theo nhóm ngày và khoảng giờ.

**Luồng thành công**

1. Hệ thống kiểm phạm vi và phát hiện giá hiệu lực chồng.
2. Lưu giá hợp lệ.
3. Các lần báo giá áp mức theo từng block.

- **Luồng thay thế** Admin điều chỉnh khoảng hoặc hiệu lực khi trùng.
- **Ngoại lệ** Từ chối cấu hình chồng và không thay giá đã xác nhận. Không tự áp giá 0 khi thiếu.
- **Hậu điều kiện** Biểu giá có hiệu lực cho yêu cầu mới, giá lịch sử được giữ.
- **Truy vết** FR-PRICE-001 · BR-004, BR-037 · WF-027 · AC-027 · DEC-014.
- **Phụ thuộc cần theo dõi** OQ-002 · FIND-REQ-016.

## Booking và vận hành sân

<a id="uc-008"></a>

### UC-008 · Tra cứu sân trống và báo giá

- **Mục tiêu** Biết khung chơi có thể đặt và tổng giá áp dụng.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Tác nhân có quyền tra cứu trong phạm vi áp dụng.
- **Kích hoạt** Chọn chi nhánh, ngày, loại sân, khoảng và số lượng.

**Luồng thành công**

1. Kiểm biên 30 phút, tối thiểu 60 phút và giờ hoạt động.
2. Đối chiếu khả dụng suốt khoảng chơi.
3. Cộng giá từng block hợp lệ và trả kết quả theo loại.

- **Luồng thay thế** Khách thay số lượng hoặc khung và tra lại.
- **Ngoại lệ** Thiếu sân hoặc block giá thì không báo có thể xác nhận. Xử lý thống nhất một số tình huống xung đột với hold theo FIND-REQ-017.
- **Hậu điều kiện** Không giữ sân. Giá và khả dụng được kiểm lại khi gửi đặt.
- **Truy vết** FR-BOOK-002, FR-PRICE-001 · BR-002, BR-004, BR-005, BR-016, BR-017, BR-037 · WF-002, WF-027 · AC-002, AC-027, AC-034, AC-045 · DEC-014, DEC-015.
- **Phụ thuộc cần theo dõi** OQ-002, OQ-003 · FIND-REQ-017.

<a id="uc-009"></a>

### UC-009 · Đặt sân theo loại

- **Mục tiêu** Giữ hoặc xác nhận đủ sân cho một buổi chơi.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Yêu cầu theo loại/số lượng, đúng giờ và cửa sổ đặt trước; không chọn mã sân vật lý.
- **Kích hoạt** Tác nhân gửi yêu cầu đặt.

**Luồng thành công**

1. Kiểm quyền, giá trên tất cả block và rảnh suốt khoảng.
2. Kiểm và giữ đủ sân cùng loại, chi nhánh và khoảng trong một thao tác, theo thứ tự định danh ổn định.
3. Lập Order chính, xác nhận theo phương thức và chỉ hiện mã sân sau xác nhận.

- **Luồng thay thế** Tại sân có thể xác nhận trước thu. Online giữ tối đa 15 phút và không sau giờ bắt đầu. Xác nhận khi đã thu xác minh và giữ còn hiệu lực.
- **Ngoại lệ** Thiếu bất kỳ sân hoặc giá thì không xác nhận/giữ lẻ. Cùng yêu cầu gửi lại không tạo Booking mới. Tiền muộn đi UC-027.
- **Hậu điều kiện** Giữ đủ hoặc xác nhận một Booking cho một buổi; không giữ một phần.
- **Truy vết** FR-BOOK-001, FR-ORDER-001 · BR-005, BR-007, BR-016, BR-017, BR-018, BR-019, BR-038, BR-045 · WF-003, WF-004, WF-007, WF-014 · AC-003, AC-004, AC-038, AC-046, AC-049, AC-054 · DEC-014, DEC-015, DEC-016, DEC-019, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-002, OQ-003, OQ-004, OQ-007, OQ-012 · FIND-REQ-004, FIND-REQ-012, FIND-REQ-017.

<a id="uc-010"></a>

### UC-010 · Đặt chuỗi định kỳ

- **Mục tiêu** Tạo các buổi lặp đã chọn và Order chính của từng buổi.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có nhu cầu lặp tuần, kỳ mặc định tối đa một tháng, các thứ và các khung trong ngày.
- **Kích hoạt** Tác nhân yêu cầu xem trước và xác nhận các buổi chọn.

**Luồng thành công**

1. Hiển thị buổi dự kiến và xung đột.
2. Tác nhân thay hoặc loại buổi trùng.
3. Kiểm lại từng buổi chọn trước xác nhận, ghi Booking và Order chính riêng, giá theo ngày/giờ thực.

- **Luồng thay thế** Thu đủ từng Order tại sân, không tự giảm giá lặp; có thể hủy/đổi từng buổi qua UC-012/013.
- **Ngoại lệ** Không sinh lại buổi đã hủy, không thu gộp và không tự xác nhận buổi xung đột. Quan hệ cửa sổ đặt trước và online nhiều buổi theo OQ-005/006.
- **Hậu điều kiện** Ghi kết quả từng buổi, tiền và chuỗi được phân biệt.
- **Truy vết** FR-REC-001, FR-BOOK-001, FR-ORDER-001 · BR-006, BR-007, BR-018, BR-019, BR-033, BR-034, BR-038, BR-040 · WF-006 · AC-006, AC-030, AC-031, AC-049 · DEC-015, DEC-017, DEC-018.
- **Phụ thuộc cần theo dõi** OQ-003, OQ-005, OQ-006 · FIND-REQ-017.

<a id="uc-011"></a>

### UC-011 · Đặt sân walk-in

- **Mục tiêu** Phục vụ khách tại quầy mà không bắt buộc có tài khoản.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Staff đúng chi nhánh hoặc Admin đã chọn chi nhánh.
- **Kích hoạt** Khách tại quầy đề nghị đặt.

**Luồng thành công**

1. Ghi tên và điện thoại khách.
2. Kiểm giá, toàn bộ số sân và quyền.
3. Tạo Booking và Order chính theo điều kiện xác nhận tại sân.

- **Luồng thay thế** Khách có tài khoản dùng luồng Customer nếu phù hợp. Walk-in không tài khoản không tích điểm.
- **Ngoại lệ** Từ chối thiếu sân, giá hoặc ngoài phạm vi. Không tạo tài khoản bắt buộc.
- **Hậu điều kiện** Booking/Order ghi thông tin walk-in tối thiểu.
- **Truy vết** FR-AUTH-001, FR-BOOK-001, FR-ORDER-001 · BR-001, BR-007, BR-022, BR-038 · WF-005 · AC-005, AC-042 · DEC-013, DEC-015, DEC-019.
- **Phụ thuộc cần theo dõi** OQ-001, OQ-003, OQ-007.

<a id="uc-012"></a>

### UC-012 · Hủy Booking hoặc buổi định kỳ

- **Mục tiêu** Kết thúc lượt đặt không còn sử dụng và chuyển xét hoàn nếu đủ điều kiện.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Tác nhân có quyền, lượt còn điều kiện hủy.
- **Kích hoạt** Tác nhân chọn hủy một buổi, Booking hoặc chuỗi.

**Luồng thành công**

1. Kiểm giờ, quyền và giao dịch thu.
2. Ghi hủy và giải phóng suất.
3. Chuyển UC-028 khi đủ căn cứ hoàn, giữ lịch sử giao dịch.

- **Luồng thay thế** Hủy chuỗi chỉ chạm buổi tương lai đủ điều kiện. Khách hủy ít nhất 24 giờ trước chơi đủ điều kiện hoàn đủ; dưới 24 giờ không hoàn theo lý do khách.
- **Ngoại lệ** Từ chối sai quyền, trạng thái hoặc mốc. Cách chốt Order liên quan theo FIND-REQ-014.
- **Hậu điều kiện** Trạng thái Booking và yêu cầu xét hoàn được ghi riêng; hủy một buổi không hủy buổi khác.
- **Truy vết** FR-BOOK-001, FR-REC-001, FR-PAY-002 · BR-021, BR-032, BR-034, BR-046 · WF-016, WF-030 · AC-016, AC-030, AC-031, AC-043 · DEC-016, DEC-017, DEC-018, DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-004, OQ-005, OQ-006, OQ-011, OQ-012 · FIND-REQ-004, FIND-REQ-012, FIND-REQ-014.

<a id="uc-013"></a>

### UC-013 · Đổi lịch Booking

- **Mục tiêu** Chuyển buổi sang khung mới mà vẫn bảo toàn lịch khi đổi thất bại.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Booking còn quyền đổi trước giờ bắt đầu.
- **Kích hoạt** Tác nhân gửi khung mới.

**Luồng thành công**

1. Kiểm và giữ đủ tài nguyên mới trước khi giải phóng cũ.
2. Chưa thu thì tính lại giá.
3. Đã thu cùng giá thì đổi và giữ số tiền lịch sử.

- **Luồng thay thế** Đã thu khác giá dùng luồng hủy, xét hoàn và giao dịch mới. Nếu có HLV, kiểm lịch phụ thuộc.
- **Ngoại lệ** Thất bại giữ lịch cũ. Xử lý tiền khi khác giá trong cửa sổ không hoàn vẫn chờ OQ-004.
- **Hậu điều kiện** Chỉ có lịch mới hiệu lực sau bước đổi thành công, lịch sử giữ nguyên.
- **Truy vết** FR-BOOK-001, FR-REC-001, FR-COACH-001, FR-PAY-002 · BR-023, BR-028, BR-038, BR-042, BR-046 · WF-017 · AC-017, AC-037, AC-039, AC-056 · DEC-016, DEC-017, DEC-021, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-004, OQ-005, OQ-009, OQ-012 · FIND-REQ-012, FIND-REQ-014, FIND-REQ-017.

<a id="uc-014"></a>

### UC-014 · Check-in

- **Mục tiêu** Ghi khách đã đến và kiểm điều kiện sử dụng sân.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Booking xác nhận, đúng chi nhánh.
- **Kích hoạt** Staff hoặc Admin ghi khách tới.

**Luồng thành công**

1. Kiểm quyền, thời điểm và trạng thái.
2. Tại sân đã thu đủ.
3. Ghi check-in tối đa 15 phút sớm và chỉ bàn giao sân khi khả dụng.

- **Luồng thay thế** Khách đến sớm có thể check-in theo điều kiện đã duyệt, chờ nếu sân chưa khả dụng.
- **Ngoại lệ** Từ chối khi chưa đủ tiền tại sân, Booking hủy hoặc sai quyền.
- **Hậu điều kiện** Ghi thời điểm đến riêng với Payment và thời điểm sử dụng sân.
- **Truy vết** FR-BOOK-001, FR-PAY-001, FR-AUTH-001 · BR-001, BR-025, BR-039 · WF-018 · AC-018, AC-040, AC-042 · DEC-013, DEC-015, DEC-016, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-001, OQ-003, OQ-004, OQ-012 · FIND-REQ-012.

<a id="uc-015"></a>

### UC-015 · Check-out

- **Mục tiêu** Kết thúc buổi và trả suất sân.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Lượt đã check-in và đạt mốc bàn giao.
- **Kích hoạt** Staff hoặc Admin kết thúc buổi.

**Luồng thành công**

1. Kiểm trạng thái và quyền.
2. Ghi check-out, trả suất và cập nhật việc phục vụ.
3. Khi điều kiện đủ, đánh giá điểm theo Order.

- **Luồng thay thế** Nếu còn tình huống dịch vụ/tiền, giữ luồng xử lý riêng.
- **Ngoại lệ** Từ chối check-out lượt chưa check-in; không gia hạn giữa buổi.
- **Hậu điều kiện** Buổi kết thúc, không suy ra Order đã hoàn tất từ việc trả sân.
- **Truy vết** FR-BOOK-001 · BR-020, BR-025 · WF-019 · AC-019, AC-041 · DEC-016, DEC-022.
- **Phụ thuộc cần theo dõi** OQ-004, OQ-010 · FIND-REQ-004, FIND-REQ-014.

<a id="uc-016"></a>

### UC-016 · Xử lý no-show

- **Mục tiêu** Giải phóng suất khi khách không đến đúng điều kiện.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Đã qua 15 phút từ lúc bắt đầu, khách chưa check-in.
- **Kích hoạt** Staff hoặc Admin yêu cầu ghi no-show.

**Luồng thành công**

1. Kiểm quyền và trạng thái mới nhất.
2. Nếu điều kiện vẫn đúng, ghi no-show và giải phóng sân.
3. Áp dụng không hoàn theo lý do no-show.

- **Luồng thay thế** Nếu check-in hợp lệ đã được ghi trước, giữ kết quả check-in.
- **Ngoại lệ** Hai thao tác tranh nhau chỉ có một chuyển hợp lệ. Trạng thái Order liên quan theo FIND-REQ-014.
- **Hậu điều kiện** Sân được trả khi no-show hợp lệ, nguyên nhân được lưu.
- **Truy vết** FR-BOOK-001, FR-PAY-002 · BR-021, BR-046 · WF-020 · AC-020 · DEC-016, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-004, OQ-012 · FIND-REQ-004, FIND-REQ-012, FIND-REQ-014.

<a id="uc-017"></a>

### UC-017 · Điều phối sân thay thế

- **Mục tiêu** Duy trì buổi chơi khi sân đã phân mất khả dụng.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Sân đã phân không còn khả dụng.
- **Kích hoạt** Staff hoặc Admin xem phương án thay.

**Luồng thành công**

1. Kiểm loại, chi nhánh, khoảng và phân bổ hiệu lực.
2. Giữ sân mới phù hợp và cập nhật phân bổ.
3. Giữ dấu vết sân cũ.

- **Luồng thay thế** Không có sân phù hợp thì chuyển xử lý sự cố và xét hoàn phần không cung cấp theo UC-028.
- **Ngoại lệ** Không ghi đè lịch bị trùng hoặc đổi sân giữa buổi theo thông lệ.
- **Hậu điều kiện** Ghi kết quả điều phối hoặc lý do không cung cấp.
- **Truy vết** FR-COURT-001, FR-BOOK-001, FR-PAY-002 · BR-003, BR-005, BR-017, BR-046 · WF-004, WF-021, WF-030 · AC-048, AC-055 · DEC-015, DEC-016, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-003, OQ-004, OQ-012 · FIND-REQ-004, FIND-REQ-014, FIND-REQ-017.

<a id="uc-018"></a>

### UC-018 · Lập lịch bảo trì

- **Mục tiêu** Chặn suất cho công việc bảo trì không xung đột.
- **Tác nhân chính** Admin, Staff.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Người thao tác có quyền với sân.
- **Kích hoạt** Yêu cầu ghi khoảng bảo trì.

**Luồng thành công**

1. Chọn sân và khoảng.
2. Kiểm xung đột theo cùng lịch dùng sân với Booking và giải.
3. Ghi bảo trì nếu đủ điều kiện.

- **Luồng thay thế** Sự cố ảnh hưởng sân đã phân chuyển UC-017.
- **Ngoại lệ** Từ chối ghi đè phân bổ hiệu lực, ghi riêng điểm chưa chốt về đồng nhất online hold theo FIND-REQ-017.
- **Hậu điều kiện** Khung bảo trì được phản ánh trong khả dụng.
- **Truy vết** FR-COURT-001 · BR-003, BR-017 · WF-021 · AC-021, AC-024 · DEC-015.
- **Phụ thuộc cần theo dõi** OQ-003 · FIND-REQ-017.

## Order, dịch vụ và HLV

<a id="uc-019"></a>

### UC-019 · Xem Booking, Order và chứng từ

- **Mục tiêu** Tra cứu lịch, khoản mua và chứng từ trong phạm vi quyền.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có Order trong phạm vi quyền.
- **Kích hoạt** Tác nhân yêu cầu xem giao dịch/chứng từ.

**Luồng thành công**

1. Kiểm sở hữu hoặc chi nhánh.
2. Hiển thị lịch và trạng thái Booking trong phạm vi.
3. Hiển thị Order chính và các Order bổ sung tách bạch.
4. Cung cấp dữ liệu chứng từ dựa trên Order/Payment.

- **Luồng thay thế** Giao dịch độc lập tại sân được truy theo Order phù hợp.
- **Ngoại lệ** Từ chối ngoài quyền, không suy ra số thực thu chỉ từ tổng Order.
- **Hậu điều kiện** Đọc dữ liệu và lịch sử có quyền. Định dạng chứng từ còn theo OQ-007.
- **Truy vết** FR-ORDER-001, FR-AUTH-001, FR-BOOK-001 · BR-001, BR-007, BR-024, BR-040 · WF-001, WF-007 · AC-007, AC-033, AC-050 · DEC-013, DEC-019.
- **Phụ thuộc cần theo dõi** OQ-001, OQ-007.

<a id="uc-020"></a>

### UC-020 · Quản lý danh mục dịch vụ

- **Mục tiêu** Duy trì danh mục, giá và khả dụng phục vụ tại chi nhánh.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin có quyền cấu hình.
- **Kích hoạt** Admin cập nhật danh mục theo chi nhánh.

**Luồng thành công**

1. Nhập tên, giá và tình trạng khả dụng.
2. Hệ thống kiểm cấu hình.
3. Lưu để Staff xác nhận yêu cầu trước khi thu.

- **Luồng thay thế** Đặt dịch vụ không khả dụng khi cần.
- **Ngoại lệ** Không tạo sổ kho hoặc cam kết tồn thời gian thực.
- **Hậu điều kiện** Có danh mục dùng cho vợt theo lượng/buổi và nước theo lượng.
- **Truy vết** FR-SERVICE-001 · BR-008, BR-041 · WF-008, WF-009 · AC-008, AC-009, AC-050 · DEC-020.
- **Phụ thuộc cần theo dõi** OQ-008.

<a id="uc-021"></a>

### UC-021 · Yêu cầu hoặc ghi dịch vụ vào Order

- **Mục tiêu** Ghi dịch vụ đủ điều kiện và lập Order phù hợp với tình trạng thu.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có yêu cầu giá và danh mục; Staff xác nhận khả dụng trước thu.
- **Kích hoạt** Customer yêu cầu trước hoặc Staff/Admin ghi phát sinh tại sân.

**Luồng thành công**

1. Xác nhận dịch vụ và khoản hợp lệ.
2. Ghi số lượng, đơn giá, thành tiền vào Order chính chưa thu nếu đủ điều kiện.
3. Giữ lịch sử số tiền.

- **Luồng thay thế** Order sân 300.000 VND đã thu, thêm vợt 60.000 và nước 30.000 thì lập Order mới 90.000. Bán dịch vụ độc lập tại sân được phép.
- **Ngoại lệ** Không thu dịch vụ chưa xác nhận, không sửa số tiền đơn đã thu. Luồng online có khoản chờ xác nhận theo OQ-008.
- **Hậu điều kiện** Có khoản hoặc Order đúng phạm vi, tách biệt với việc thu.
- **Truy vết** FR-SERVICE-001, FR-ORDER-001 · BR-007, BR-008, BR-040, BR-041 · WF-007, WF-008, WF-009 · AC-007, AC-008, AC-009, AC-050 · DEC-019, DEC-020, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-007, OQ-008, OQ-012 · FIND-REQ-014.

<a id="uc-022"></a>

### UC-022 · Ghi giao và trả vợt

- **Mục tiêu** Ghi lại việc bàn giao và hoàn trả vợt của lượt thuê.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có khoản thuê vợt hợp lệ tại chi nhánh.
- **Kích hoạt** Staff/Admin giao hoặc nhận trả vợt.

**Luồng thành công**

1. Kiểm khoản thuê và quyền.
2. Ghi giao/nhận trả theo lượng và buổi.
3. Lưu trạng thái phục vụ để đối chiếu.

- **Luồng thay thế** Nếu chưa thể giao, báo khả dụng thực tế và không xác nhận khoản chưa phục vụ.
- **Ngoại lệ** Từ chối ngoài quyền hoặc trạng thái sai. Không mở quy trình kho, mất/hỏng.
- **Hậu điều kiện** Ghi dấu vết giao trả của khoản thuê.
- **Truy vết** FR-SERVICE-001 · BR-008, BR-041 · WF-008 · AC-008 · DEC-020.
- **Phụ thuộc cần theo dõi** OQ-008.

<a id="uc-023"></a>

### UC-023 · Quản lý hồ sơ và lịch HLV

- **Mục tiêu** Duy trì thông tin và khả dụng của HLV theo chi nhánh.
- **Tác nhân chính** Admin, Staff.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin quản lý hồ sơ; Staff được cấp quyền chỉ quản lý khả dụng ở chi nhánh mình.
- **Kích hoạt** Tác nhân yêu cầu cập nhật hồ sơ/lịch.

**Luồng thành công**

1. Admin cập nhật hồ sơ gắn một chi nhánh và căn cứ giá.
2. Người có quyền cập nhật lịch khả dụng.
3. Kiểm các lượt HLV độc lập đã có trước xác nhận thay đổi.

- **Luồng thay thế** Staff thao tác khả dụng khi được phân quyền.
- **Ngoại lệ** Từ chối quyền sai và xử lý xung đột lịch. HLV không có vai trò đăng nhập riêng.
- **Hậu điều kiện** Hồ sơ và khả dụng phản ánh phạm vi đã duyệt.
- **Truy vết** FR-COACH-001 · BR-009, BR-028 · WF-010 · AC-010, AC-037, AC-047 · DEC-021.
- **Phụ thuộc cần theo dõi** OQ-009.

<a id="uc-024"></a>

### UC-024 · Đặt HLV gắn Booking

- **Mục tiêu** Giữ lịch với HLV cụ thể trong khoảng Booking.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có Booking phù hợp hoặc đang yêu cầu sân cùng HLV được chọn.
- **Kích hoạt** Customer gửi khung thuê hoặc Staff/Admin hỗ trợ theo quyền.

**Luồng thành công**

1. Kiểm HLV cụ thể cùng chi nhánh, khoảng nằm trong buổi, tối thiểu 60 phút và giá theo block 30 phút.
2. Kiểm lịch HLV.
3. Ghi lượt thuê và phí vào Order.

- **Luồng thay thế** Nếu đặt cùng sân, kiểm và giữ đủ cả hai trong một thao tác. Có thể chọn giờ hoặc HLV khác nếu thiếu.
- **Ngoại lệ** Không thuê độc lập, không xác nhận hai lượt HLV độc lập trùng giờ và không tự bỏ HLV khỏi yêu cầu.
- **Hậu điều kiện** Lượt thuê và khoản Order gắn với Booking; thiếu tài nguyên chung thì không có xác nhận một phần.
- **Truy vết** FR-COACH-001, FR-BOOK-001, FR-ORDER-001 · BR-007, BR-009, BR-028, BR-038, BR-042 · WF-003, WF-010 · AC-010, AC-037, AC-047, AC-051 · DEC-015, DEC-016, DEC-019, DEC-021.
- **Phụ thuộc cần theo dõi** OQ-003, OQ-004, OQ-007, OQ-009 · FIND-REQ-004, FIND-REQ-017.

## Thanh toán, hoàn tiền và ưu đãi

<a id="uc-025"></a>

### UC-025 · Thanh toán online

- **Mục tiêu** Hoàn tất khoản thu online và cập nhật các trạng thái đủ điều kiện.
- **Tác nhân chính** Customer.
- **Tác nhân hỗ trợ** Nhà cung cấp thanh toán.
- **Tiền điều kiện** Order đủ điều kiện thu, tài nguyên liên quan được giữ hợp lệ nếu là đặt sân online.
- **Kích hoạt** Customer chọn thanh toán online.

**Luồng thành công**

1. Tạo lần thử qua nhà cung cấp sandbox.
2. Đối chiếu đúng tham chiếu và đủ tiền.
3. Ghi thu một lần và xác nhận Booking online nếu giữ còn hiệu lực.
4. Ghi voucher dùng sau thu hợp lệ.

- **Luồng thay thế** Thất bại được thử lại khi đủ điều kiện. Giữ tối đa 15 phút và không qua giờ chơi; trả sân/voucher khi đến hạn.
- **Ngoại lệ** Không thu một phần, đặt cọc hoặc trả góp. Kết quả muộn/không rõ chuyển UC-027.
- **Hậu điều kiện** Payment lưu bằng chứng; Booking và Order chỉ chuyển theo điều kiện riêng.
- **Truy vết** FR-PAY-001, FR-BOOK-001, FR-ORDER-001, FR-VOUCHER-001 · BR-012, BR-025, BR-030, BR-031, BR-045 · WF-013, WF-014 · AC-014, AC-032, AC-054 · DEC-019, DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-007, OQ-011, OQ-012 · FIND-REQ-012, FIND-REQ-015.

<a id="uc-026"></a>

### UC-026 · Ghi thanh toán tại sân

- **Mục tiêu** Xác nhận khoản thu đầy đủ tại quầy với chứng cứ phù hợp.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Order có số phải thu và người ghi đúng quyền.
- **Kích hoạt** Khách trả tiền mặt hoặc chuyển khoản xác minh tại sân.

**Luồng thành công**

1. Kiểm quyền, Order, số tiền và chứng cứ.
2. Ghi đủ một lần.
3. Cập nhật quyền check-in nếu các điều kiện còn lại đáp ứng.

- **Luồng thay thế** Mỗi buổi định kỳ thu Order riêng. Voucher trên Order tại sân chưa trả vẫn theo OQ-011.
- **Ngoại lệ** Từ chối ngoài quyền, số thiếu hoặc thu lặp.
- **Hậu điều kiện** Ghi khoản thu và lịch sử riêng, không tự check-in.
- **Truy vết** FR-PAY-001, FR-ORDER-001, FR-BOOK-001 · BR-001, BR-012, BR-025, BR-031, BR-039 · WF-015, WF-018 · AC-015, AC-032, AC-035, AC-040 · DEC-013, DEC-018, DEC-019, DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-001, OQ-006, OQ-007, OQ-011, OQ-012 · FIND-REQ-012, FIND-REQ-015.

<a id="uc-027"></a>

### UC-027 · Đối soát kết quả thanh toán

- **Mục tiêu** Làm rõ kết quả thanh toán chưa xác định hoặc đến muộn.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** Nhà cung cấp thanh toán.
- **Tiền điều kiện** Kết quả online chưa rõ hoặc đến sau khi giữ hết hạn.
- **Kích hoạt** Hệ thống ghi khoản cần đối soát và Admin xử lý trong phạm vi được cấp quyền.

**Luồng thành công**

1. Kiểm chứng tham chiếu, số tiền, trạng thái giữ và lịch sử thu.
2. Giữ dấu vết đối soát.
3. Tiền muộn không khôi phục Booking đã hết giữ.

- **Luồng thay thế** Nếu dữ liệu còn thiếu, tiếp tục trạng thái chờ đối soát theo quy trình đã duyệt.
- **Ngoại lệ** Không ghi thu trùng, không tự dùng lại voucher đã giải phóng. Cách kết thúc đối soát và phối hợp voucher còn mở.
- **Hậu điều kiện** Giữ bằng chứng và trạng thái ngoại lệ, chưa xác lập kết quả tài chính không có căn cứ.
- **Truy vết** FR-PAY-001, FR-BOOK-001, FR-VOUCHER-001 · BR-012, BR-030, BR-031, BR-045 · WF-013, WF-014 · AC-014, AC-054 · DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-011, OQ-012 · FIND-REQ-012, FIND-REQ-015.

<a id="uc-028"></a>

### UC-028 · Xét và ghi nhận hoàn tiền

- **Mục tiêu** Ghi khoản hoàn có căn cứ và bảo toàn giao dịch thu gốc.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có giao dịch thu gốc và căn cứ xét hoàn.
- **Kích hoạt** Admin tiếp nhận hoặc duyệt yêu cầu hoàn.

**Luồng thành công**

1. Kiểm mốc/lý do và phần đủ điều kiện.
2. Admin duyệt và ghi giao dịch hoàn riêng.
3. Chỉ xác nhận hoàn tất khi có bằng chứng thành công.

- **Luồng thay thế** Hủy từ 24 giờ trở lên hoàn đủ theo điều kiện; cơ sở không cung cấp sân/HLV xét hoàn phần bị ảnh hưởng. Sau hoàn xử lý điểm và voucher theo quyết định, gồm voucher còn hạn khi hoàn đủ đủ điều kiện.
- **Ngoại lệ** Từ chối vượt trần, dưới 24 giờ do khách hoặc no-show. Thiếu bằng chứng thì chờ; xử lý điểm đã tiêu và hoàn một phần theo OQ-010/011.
- **Hậu điều kiện** Giao dịch thu giữ nguyên, lịch sử hoàn và tác động được truy vết.
- **Truy vết** FR-PAY-002, FR-LOYALTY-001, FR-VOUCHER-001 · BR-032, BR-043, BR-044, BR-046 · WF-016, WF-030 · AC-016, AC-043, AC-044, AC-052, AC-053, AC-055, AC-058 · DEC-022, DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-010, OQ-011, OQ-012 · FIND-REQ-004, FIND-REQ-012, FIND-REQ-014, FIND-REQ-015.

<a id="uc-029"></a>

### UC-029 · Quản lý ưu đãi đổi voucher

- **Mục tiêu** Thiết lập ưu đãi đổi điểm phù hợp với chính sách voucher.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin được phép cấu hình ưu đãi.
- **Kích hoạt** Admin gửi cấu hình đổi.

**Luồng thành công**

1. Ghi giá trị giảm cố định, ngưỡng đổi, giá trị đơn tối thiểu và hạn mặc định 30 ngày nếu không cấu hình khác.
2. Kiểm điều kiện áp dụng trên Order chính có phí sân.
3. Lưu cấu hình hợp lệ.

- **Luồng thay thế** Admin điều chỉnh điều kiện theo quyền và phạm vi đã duyệt.
- **Ngoại lệ** Từ chối dữ liệu sai; không tự dùng giá trị minh họa làm cấu hình thực tế.
- **Hậu điều kiện** Có ưu đãi cấu hình để Customer đổi điểm.
- **Truy vết** FR-VOUCHER-001 · BR-011, BR-035 · WF-012, WF-013 · AC-012, AC-013 · DEC-023.
- **Phụ thuộc cần theo dõi** OQ-011.

<a id="uc-030"></a>

### UC-030 · Đổi điểm lấy voucher

- **Mục tiêu** Nhận một voucher và ghi nhận số điểm đã đổi.
- **Tác nhân chính** Customer.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Customer có tài khoản và có ưu đãi đang áp dụng.
- **Kích hoạt** Customer yêu cầu đổi.

**Luồng thành công**

1. Kiểm đủ điểm và yêu cầu chưa xử lý.
2. Trừ điểm và cấp voucher một lần.
3. Ghi lịch sử theo giao dịch nguồn.

- **Luồng thay thế** Điểm tự cộng sau thu và phục vụ, một điểm mỗi 10.000 VND đủ điều kiện sau giảm, làm tròn xuống; được xử lý trong luồng tương ứng.
- **Ngoại lệ** Thiếu điểm hoặc cấp thất bại không trừ; gửi lại không cấp trùng; voucher hết hạn không tự trả điểm.
- **Hậu điều kiện** Ghi voucher và số dư, cấm chuyển cho tài khoản khác.
- **Truy vết** FR-LOYALTY-001, FR-VOUCHER-001 · BR-010, BR-011, BR-029 · WF-011, WF-012 · AC-011, AC-012 · DEC-022, DEC-023.
- **Phụ thuộc cần theo dõi** OQ-010, OQ-011.

<a id="uc-031"></a>

### UC-031 · Áp voucher cho Order

- **Mục tiêu** Giảm số phải thu của Order đủ điều kiện bằng voucher.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Voucher thuộc đúng tài khoản, còn hạn; Order chính có phí sân.
- **Kích hoạt** Tác nhân yêu cầu áp voucher.

**Luồng thành công**

1. Kiểm điều kiện, tối đa một voucher, số phải thu vẫn dương.
2. Giữ voucher lúc chờ thu theo phương thức áp dụng.
3. Chỉ ghi dùng sau thu xác minh.

- **Luồng thay thế** Trả giữ khi thất bại/hết hạn. Hoàn đủ đủ điều kiện có thể khôi phục voucher còn hạn mà không trả thêm điểm đổi.
- **Ngoại lệ** Không áp lặp khi hai Order tranh voucher. Tình huống giữ tại sân chưa trả, hoàn một phần và tiền muộn sau giải phóng còn mở.
- **Hậu điều kiện** Voucher và giảm giá có liên kết với đúng Order, trạng thái sử dụng có dấu vết.
- **Truy vết** FR-VOUCHER-001, FR-ORDER-001, FR-PAY-001 · BR-030, BR-035, BR-044, BR-045 · WF-013, WF-014, WF-030 · AC-013, AC-053, AC-054 · DEC-023, DEC-024.
- **Phụ thuộc cần theo dõi** OQ-011, OQ-012 · FIND-REQ-015.

## Giải đấu

<a id="uc-032"></a>

### UC-032 · Tạo và công bố giải đấu

- **Mục tiêu** Mở một giải hợp lệ của một chi nhánh.
- **Tác nhân chính** Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Admin có quyền và chọn một chi nhánh.
- **Kích hoạt** Admin tạo/công bố giải.

**Luồng thành công**

1. Cấu hình giải đôi loại trực tiếp miễn phí, giới hạn đội và thông tin giải thưởng mô tả.
2. Kiểm cấu hình và quyền.
3. Công bố khi đủ điều kiện.

- **Luồng thay thế** Giữ nháp nếu chưa đủ điều kiện công bố.
- **Ngoại lệ** Từ chối tạo bởi Staff/Customer hoặc giải liên chi nhánh.
- **Hậu điều kiện** Giải có cấu hình và trạng thái đăng ký phù hợp.
- **Truy vết** FR-EVENT-001 · BR-013, BR-027, BR-047 · WF-022 · AC-022, AC-036 · DEC-025.
- **Phụ thuộc cần theo dõi** OQ-013.

<a id="uc-033"></a>

### UC-033 · Đăng ký đội thi đấu

- **Mục tiêu** Nhận kết quả xét đăng ký cho đội đôi.
- **Tác nhân chính** Customer.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Giải đang mở, Customer có quyền đăng ký.
- **Kích hoạt** Customer gửi đội đôi.

**Luồng thành công**

1. Kiểm đúng hai người, một người chỉ thuộc một đội trong giải và còn suất.
2. Tự xác nhận đội hợp lệ.
3. Ghi kết quả xét duyệt.

- **Luồng thay thế** Đội đã xác nhận vẫn có vòng đời sau xét duyệt; điều kiện và mốc rút đội theo OQ-013.
- **Ngoại lệ** Từ chối đội trùng người hoặc vượt giới hạn. Định danh người chơi phải được làm rõ trước phần triển khai chống trùng.
- **Hậu điều kiện** Đội được xác nhận hoặc nhận lý do từ chối; không thu phí.
- **Truy vết** FR-EVENT-001 · BR-027, BR-047 · WF-023 · AC-023, AC-036 · DEC-025.
- **Phụ thuộc cần theo dõi** OQ-013.

<a id="uc-034"></a>

### UC-034 · Xếp nhánh và lịch trận

- **Mục tiêu** Bố trí nhánh đấu và suất sân hợp lệ.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Giải đủ điều kiện xếp, danh sách đội hợp lệ đã xác định.
- **Kích hoạt** Người vận hành yêu cầu xếp nhánh và lịch.

**Luồng thành công**

1. Lập nhánh loại trực tiếp, xử lý BYE.
2. Kiểm sân/đội/người theo lịch chung.
3. Xác nhận các trận xếp được.

- **Luồng thay thế** Đổi sân/giờ khi xung đột. BYE đi tiếp không chiếm sân thi đấu.
- **Ngoại lệ** Không ghi đè phân bổ còn hiệu lực; giữ quy tắc online hold theo phạm vi được duyệt và backlog FIND-REQ-017.
- **Hậu điều kiện** Có lịch trận và suất sân hợp lệ hoặc báo lịch không xếp được.
- **Truy vết** FR-EVENT-001, FR-COURT-001 · BR-001, BR-003, BR-017, BR-026, BR-047 · WF-024 · AC-021, AC-024 · DEC-015, DEC-025.
- **Phụ thuộc cần theo dõi** OQ-003, OQ-013 · FIND-REQ-017.

<a id="uc-035"></a>

### UC-035 · Ghi kết quả và tiến vòng

- **Mục tiêu** Ghi kết quả và đưa đội thắng vào đúng vòng.
- **Tác nhân chính** Staff, Admin.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có trận và người vận hành đúng phạm vi.
- **Kích hoạt** Người vận hành nhập hoặc hiệu chỉnh kết quả.

**Luồng thành công**

1. Ghi điểm và đội thắng.
2. Đưa đúng đội thắng đi tiếp một lần.
3. Lưu kết quả giải khi đủ điều kiện.

- **Luồng thay thế** Hiệu chỉnh trong phạm vi cho phép và giữ lịch sử.
- **Ngoại lệ** Không ghi đè trận sau đã đấu, không tạo lượt tiến vòng lặp. Chi tiết định dạng điểm theo OQ-013.
- **Hậu điều kiện** Kết quả, trạng thái trận và nhánh đấu nhất quán.
- **Truy vết** FR-EVENT-001 · BR-001, BR-026 · WF-025 · AC-025 · DEC-025.
- **Phụ thuộc cần theo dõi** OQ-013.

## Luật và báo cáo

<a id="uc-036"></a>

### UC-036 · Tra cứu luật chơi

- **Mục tiêu** Đọc luật chơi tiếng Việt và nguồn tham khảo.
- **Tác nhân chính** Guest, Customer.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Có trang luật công khai.
- **Kích hoạt** Khách mở trang luật.

**Luồng thành công**

1. Hiển thị nội dung tiếng Việt tĩnh về ghi điểm, giao bóng, non-volley và luật căn bản.
2. Hiện nguồn và ấn bản USA Pickleball đã xác minh.

- **Luồng thay thế** Người xem tra lại nội dung từ trang công khai.
- **Ngoại lệ** Không yêu cầu đăng nhập và không cung cấp chức năng trọng tài tự động.
- **Hậu điều kiện** Thông tin đã hiển thị, không phát sinh thay đổi dữ liệu nghiệp vụ.
- **Truy vết** FR-RULE-001 · BR-014 · WF-028 · AC-028 · DEC-026.
- **Phụ thuộc cần theo dõi** OQ-014.

<a id="uc-037"></a>

### UC-037 · Xem báo cáo theo quyền

- **Mục tiêu** Xem số liệu vận hành và dòng tiền đúng kỳ, chi nhánh và quyền.
- **Tác nhân chính** Admin, Staff.
- **Tác nhân hỗ trợ** —.
- **Tiền điều kiện** Tác nhân được cấp quyền báo cáo.
- **Kích hoạt** Tác nhân chọn kỳ và chi nhánh trong phạm vi.

**Luồng thành công**

1. Kiểm phạm vi.
2. Hiển thị doanh thu ngày/tháng, theo chi nhánh, thực thu, lịch sân/Booking và số lượt theo trạng thái theo FR.
3. Tách Booking xác nhận với thu, hoàn và phục vụ.

- **Luồng thay thế** Các chỉ số SHOULD/COULD tuân theo mức ưu tiên đã duyệt và định nghĩa còn mở.
- **Ngoại lệ** Từ chối ngoài quyền; không suy ra doanh thu kế toán chỉ từ thực thu.
- **Hậu điều kiện** Báo cáo đúng kỳ và phạm vi, thực thu trừ khoản hoàn thành công.
- **Truy vết** FR-REPORT-001, FR-AUTH-001 · BR-001, BR-015, BR-024 · WF-029 · AC-029 · DEC-013, DEC-027.
- **Phụ thuộc cần theo dõi** OQ-001, OQ-015.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp đặc tả Mission 02.
