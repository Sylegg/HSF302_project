# Yêu cầu chức năng

- **Phiên bản** 0.3
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Đặc tả chức năng, dữ liệu nghiệp vụ và điều kiện nghiệm thu.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## FR-AUTH-001 · Xác thực, tài khoản và quyền theo chi nhánh

- **Mô tả** Customer đăng ký/đăng nhập bằng số điện thoại và mật khẩu.
- **Tác nhân chính** Guest, Customer, Admin, Staff.
- **Tiền điều kiện và kích hoạt** Guest đăng ký hoặc khôi phục. Người dùng đăng nhập. Admin thực hiện quản trị tài khoản hoặc Staff/Admin thực hiện nghiệp vụ có phạm vi chi nhánh.
- **Hành vi kỳ vọng** Customer đăng ký/đăng nhập bằng số điện thoại và mật khẩu. Xác minh qua email OTP, khôi phục qua OTP gửi email đã xác minh. Admin quản lý, khóa/mở tài khoản Staff/Customer, tạo Staff và gán đúng một chi nhánh. Staff chỉ thao tác chi nhánh mình. Admin chọn chi nhánh khi thao tác vận hành.
- **Luồng thay thế** Guest tiếp cận nội dung công khai. Walk-in qua Staff/Admin theo phạm vi được phép, ghi tên và số điện thoại.
- **Ngoại lệ** Từ chối truy cập ngoài quyền hoặc thông tin xác thực sai. Không dùng OTP SMS và không suy ra quyền sở hữu số điện thoại từ email OTP.
- **Hậu điều kiện và dữ liệu** Ghi phân công, trạng thái và căn cứ thao tác. Chi tiết OTP, phiên và lượt tương lai khi khóa xem OQ-001.
- **Quy tắc** BR-001, BR-024, BR-036.
- **Luồng chi tiết** WF-001, WF-005, WF-018.
- **Tiêu chí chấp nhận** AC-001, AC-033, AC-042, AC-057.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-013.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-001.

## FR-BRANCH-001 · Cấu hình chi nhánh và giờ hoạt động

- **Mô tả** Kiểm giờ hợp lệ và các Booking đã xác nhận.
- **Tác nhân chính** Admin.
- **Tiền điều kiện và kích hoạt** Admin chọn chi nhánh cần cấu hình và gửi giờ hoạt động từng thứ.
- **Hành vi kỳ vọng** Kiểm giờ hợp lệ và các Booking đã xác nhận. Từ chối thay đổi ảnh hưởng lịch cho đến khi các lượt đó được giải quyết.
- **Luồng thay thế** Đề xuất giờ khác hoặc chuyển xử lý lượt bị ảnh hưởng theo quyền.
- **Ngoại lệ** Thiếu quyền hoặc giờ sai thì không cập nhật.
- **Hậu điều kiện và dữ liệu** Giữ lịch giờ theo từng thứ, ngày lễ dùng giờ bình thường.
- **Quy tắc** BR-002, BR-037.
- **Luồng chi tiết** WF-003, WF-026.
- **Tiêu chí chấp nhận** AC-026, AC-045.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-014.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-002.

## FR-COURT-001 · Quản lý sân, loại sân và lịch bảo trì

- **Mô tả** Lịch bảo trì, Booking và giải dùng cùng kiểm tra xung đột.
- **Tác nhân chính** Admin, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Có cấu hình sân theo chi nhánh và yêu cầu quản lý hoặc điều phối hợp lệ.
- **Hành vi kỳ vọng** Lịch bảo trì, Booking và giải dùng cùng kiểm tra xung đột. Cấu hình sân phản ánh loại và khả dụng.
- **Luồng thay thế** Staff/Admin điều phối sân phù hợp nếu sân đã phân mất khả dụng.
- **Ngoại lệ** Không ghi đè giữ sân đã xác nhận khi lên lịch bảo trì hoặc giải.
- **Hậu điều kiện và dữ liệu** Ghi thay đổi sân/lịch và ảnh hưởng. Giữ lịch đã xác nhận nếu điều phối chưa thành công.
- **Quy tắc** BR-003, BR-017.
- **Luồng chi tiết** WF-004, WF-021.
- **Tiêu chí chấp nhận** AC-021, AC-048.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-015, DEC-016.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-003, OQ-004.

## FR-PRICE-001 · Cấu hình và báo giá sân

- **Mô tả** Tính từng block theo chi nhánh, loại, nhóm ngày và khoảng giá rồi cộng.
- **Tác nhân chính** Admin, Customer, Staff.
- **Tiền điều kiện và kích hoạt** Có chi nhánh, loại sân, ngày và khoảng hợp lệ hoặc Admin cấu hình giá.
- **Hành vi kỳ vọng** Tính từng block theo chi nhánh, loại, nhóm ngày và khoảng giá rồi cộng. Ngày lễ dùng quy tắc bình thường. Giữ giá đã xác nhận.
- **Luồng thay thế** Chưa thu và đổi lịch hợp lệ thì báo lại giá.
- **Ngoại lệ** Từ chối biểu giá hiệu lực chồng hoặc Booking thiếu giá bất kỳ block nào.
- **Hậu điều kiện và dữ liệu** Lưu căn cứ giá và số đã chốt. Chi tiết làm tròn/giá 0 chờ OQ-002.
- **Quy tắc** BR-004, BR-037.
- **Luồng chi tiết** WF-027.
- **Tiêu chí chấp nhận** AC-027.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-014, DEC-016.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-002, OQ-004.

## FR-BOOK-001 · Tạo và vận hành Booking theo loại

- **Mô tả** Kiểm và phân đủ sân rảnh toàn khoảng trong một thao tác được bảo vệ theo thứ tự định danh sân.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tiền điều kiện và kích hoạt** Chọn chi nhánh, loại, số sân, ngày/giờ trong cửa sổ đặt trước và đủ điều kiện giá.
- **Hành vi kỳ vọng** Kiểm và phân đủ sân rảnh toàn khoảng trong một thao tác được bảo vệ theo thứ tự định danh sân. Online xác nhận sau thu được xác minh và giữ còn hạn. Tại sân có thể xác nhận trước thu. Hiện mã sân sau xác nhận.
- **Luồng thay thế** Walk-in ghi tên/điện thoại. Staff/Admin xử lý check-in/out, no-show, thay sân, hủy/đổi theo quyết định. Chưa thu thì đổi giá, đã thu cùng giá đổi trực tiếp.
- **Ngoại lệ** Thiếu bất kỳ sân hoặc HLV được yêu cầu cùng lúc thì không xác nhận. Đổi thất bại giữ lịch cũ. Khác giá khi đã thu đi qua hủy, xét hoàn và giao dịch mới.
- **Hậu điều kiện và dữ liệu** Một Booking là một buổi có Order chính. Ghi lịch phân, giá và trạng thái. Cửa sổ mặc định 30 ngày. Hủy/đổi trước giờ chơi. Không kéo dài giữa buổi.
- **Quy tắc** BR-001, BR-002, BR-005, BR-007, BR-016, BR-017, BR-018, BR-019, BR-020, BR-021, BR-022, BR-023, BR-024, BR-025, BR-037, BR-038, BR-039, BR-042, BR-045, BR-046.
- **Luồng chi tiết** WF-001, WF-003, WF-004, WF-005, WF-010, WF-013, WF-014, WF-016, WF-017, WF-018, WF-019, WF-020, WF-021, WF-026, WF-030.
- **Tiêu chí chấp nhận** AC-003, AC-004, AC-005, AC-016, AC-017, AC-018, AC-019, AC-020, AC-033, AC-034, AC-038, AC-039, AC-040, AC-041, AC-042, AC-045, AC-046, AC-048, AC-049, AC-051, AC-054, AC-056, AC-057.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-014, DEC-015, DEC-016, DEC-019, DEC-021, DEC-024.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-002, OQ-003, OQ-004, OQ-007, OQ-009, OQ-012.

## FR-BOOK-002 · Tra cứu khả dụng theo loại sân

- **Mô tả** Đối chiếu giờ và lịch dùng sân gồm giải/bảo trì để trả khả dụng cho toàn khoảng.
- **Tác nhân chính** Customer, Staff, Admin.
- **Tiền điều kiện và kích hoạt** Có chi nhánh, loại sân, số lượng và khoảng hợp lệ.
- **Hành vi kỳ vọng** Đối chiếu giờ và lịch dùng sân gồm giải/bảo trì để trả khả dụng cho toàn khoảng.
- **Luồng thay thế** Cho tra lại khi đổi số sân, loại hoặc giờ.
- **Ngoại lệ** Khoảng sai hoặc không đủ suất thì không báo có thể xác nhận.
- **Hậu điều kiện và dữ liệu** Không giữ tài nguyên khi tra cứu. Kiểm lại khi gửi yêu cầu.
- **Quy tắc** BR-002, BR-005.
- **Luồng chi tiết** WF-002.
- **Tiêu chí chấp nhận** AC-002.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-014, DEC-015.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-002, OQ-003.

## FR-REC-001 · Đặt và quản lý chuỗi định kỳ

- **Mô tả** Xem trước buổi, thay thế hoặc loại buổi xung đột rồi kiểm lại các buổi đã chọn khi sinh trong luồng xác nhận.
- **Tác nhân chính** Customer, Staff, Admin theo quyền.
- **Tiền điều kiện và kích hoạt** Chọn lặp tuần, các thứ, khung giờ, số sân và kỳ giới hạn.
- **Hành vi kỳ vọng** Xem trước buổi, thay thế hoặc loại buổi xung đột rồi kiểm lại các buổi đã chọn khi sinh trong luồng xác nhận. Mỗi buổi một Order chính có giá theo ngày giờ.
- **Luồng thay thế** Hủy hoặc đổi riêng từng buổi. Hủy chuỗi chỉ chạm buổi tương lai đủ điều kiện.
- **Ngoại lệ** Không sinh lại buổi đã hủy, không tự xác nhận buổi xung đột, không thu gộp nhiều Order.
- **Hậu điều kiện và dữ liệu** Giữ mã buổi, lịch sử, giá xác nhận và xác nhận thu riêng theo Order. Lặp tối đa mặc định một tháng.
- **Quy tắc** BR-006, BR-018, BR-033, BR-034, BR-040.
- **Luồng chi tiết** WF-006, WF-016.
- **Tiêu chí chấp nhận** AC-006, AC-030, AC-031.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-017, DEC-018.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-005, OQ-006.

## FR-ORDER-001 · Order chính, bổ sung và tại sân

- **Mô tả** Một Booking có một Order chính và có thể có nhiều Order dịch vụ bổ sung.
- **Tác nhân chính** Customer, Staff, Admin theo quyền.
- **Tiền điều kiện và kích hoạt** Có Booking, dịch vụ phát sinh hoặc bán tại sân trong phạm vi.
- **Hành vi kỳ vọng** Một Booking có một Order chính và có thể có nhiều Order dịch vụ bổ sung. Mỗi Order tối đa một Booking. Ghi số lượng, đơn giá và thành tiền lịch sử. Chứng từ dựa trên Order và Payment.
- **Luồng thay thế** Order chưa thu được sửa theo kiểm soát. Dịch vụ sau thu tạo Order mới. Cho phép dịch vụ độc lập tại sân.
- **Ngoại lệ** Không sửa số tiền Order đã thu. Hóa đơn điện tử chuyên dụng ngoài phạm vi.
- **Hậu điều kiện và dữ liệu** Giữ lịch sử riêng từng Order và từng lần thu/hoàn. Chưa quyết định Invoice riêng.
- **Quy tắc** BR-007, BR-024, BR-035, BR-040.
- **Luồng chi tiết** WF-001, WF-007, WF-008, WF-009, WF-010.
- **Tiêu chí chấp nhận** AC-007, AC-033, AC-047, AC-050.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-018, DEC-019.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-006, OQ-007.

## FR-SERVICE-001 · Thuê vợt và mua nước

- **Mô tả** Staff xác nhận khả dụng thực tế trước thu.
- **Tác nhân chính** Admin, Customer, Staff.
- **Tiền điều kiện và kích hoạt** Admin cấu hình danh mục theo chi nhánh. Khách yêu cầu trước hoặc tại sân.
- **Hành vi kỳ vọng** Staff xác nhận khả dụng thực tế trước thu. Vợt tính số lượng theo buổi, nước tính số lượng. Staff ghi thêm dịch vụ và trả vợt.
- **Luồng thay thế** Dịch vụ sau thu lập Order mới nếu khách xác nhận.
- **Ngoại lệ** Không cam kết tồn thời gian thực hoặc ghi nhập, xuất, mất/hỏng trong bản đầu.
- **Hậu điều kiện và dữ liệu** Ghi khoản mua, giá lịch sử và trạng thái giao trả phù hợp.
- **Quy tắc** BR-008, BR-041.
- **Luồng chi tiết** WF-007, WF-008, WF-009.
- **Tiêu chí chấp nhận** AC-008, AC-009, AC-050.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-019, DEC-020.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-007, OQ-008.

## FR-COACH-001 · Đặt HLV gắn Booking

- **Mô tả** Đặt trong khoảng Booking, tối thiểu 60 phút, tính giá giờ theo block 30 phút.
- **Tác nhân chính** Customer, Admin, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Khách chọn HLV thuộc chi nhánh Booking. Có hồ sơ, giá và lịch HLV.
- **Hành vi kỳ vọng** Đặt trong khoảng Booking, tối thiểu 60 phút, tính giá giờ theo block 30 phút. Một nhóm có thể nhiều người. Admin quản lý hồ sơ và Admin/Staff được phép quản lý lịch.
- **Luồng thay thế** Cho đề nghị giờ hoặc HLV khác nếu thiếu khả dụng. Đổi lịch kiểm tra các phụ thuộc.
- **Ngoại lệ** Không thuê độc lập, không role HLV riêng, không xác nhận các lượt HLV độc lập chồng nhau. Yêu cầu cùng sân chỉ xác nhận nếu đủ cả hai.
- **Hậu điều kiện và dữ liệu** Ghi lượt thuê và khoản phí vào Order. Khi thất bại giữ nguyên các lượt hiện có.
- **Quy tắc** BR-007, BR-009, BR-028, BR-042.
- **Luồng chi tiết** WF-003, WF-010, WF-030.
- **Tiêu chí chấp nhận** AC-010, AC-037, AC-047, AC-051, AC-055.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-019, DEC-021.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-007, OQ-009.

## FR-LOYALTY-001 · Ghi nhận và điều chỉnh điểm

- **Mô tả** Ghi một điểm trên mỗi 10.000 VND đủ điều kiện sau giảm, làm tròn xuống.
- **Tác nhân chính** Customer có tài khoản, hệ thống.
- **Tiền điều kiện và kích hoạt** Order đã thu và dịch vụ hoàn tất hoặc phát sinh hoàn tiền cần điều chỉnh.
- **Hành vi kỳ vọng** Ghi một điểm trên mỗi 10.000 VND đủ điều kiện sau giảm, làm tròn xuống. Áp dụng phí sân, HLV và dịch vụ đủ điều kiện. Hoàn tính lại phần thanh toán đủ điều kiện còn lại.
- **Luồng thay thế** Khi thiếu số dư để điều chỉnh, ghi tình huống cần xử lý theo OQ-010.
- **Ngoại lệ** Walk-in không tài khoản không nhận điểm. Chặn ghi lặp. Điểm không hết hạn ở bản đầu.
- **Hậu điều kiện và dữ liệu** Lưu lịch sử điểm theo Order và giao dịch nguồn.
- **Quy tắc** BR-010, BR-043.
- **Luồng chi tiết** WF-011, WF-030.
- **Tiêu chí chấp nhận** AC-011, AC-052.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-022.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-010.

## FR-VOUCHER-001 · Đổi, giữ và sử dụng voucher

- **Mô tả** Đổi trừ điểm một lần.
- **Tác nhân chính** Admin, Customer, hệ thống.
- **Tiền điều kiện và kích hoạt** Có ưu đãi do Admin cấu hình hoặc Order chính đủ điều kiện có phí sân.
- **Hành vi kỳ vọng** Đổi trừ điểm một lần. Voucher giảm cố định, mặc định 30 ngày, tối đa một/Order và số phải thu lớn hơn 0. Giữ khi chờ thu áp dụng, ghi dùng sau thu thành công.
- **Luồng thay thế** Trả lượt giữ khi thất bại/hết hạn. Hoàn đủ đạt điều kiện có thể khôi phục voucher còn hạn.
- **Ngoại lệ** Không chuyển nhượng, không trả điểm do hết hạn, không tự trả điểm đã đổi khi khôi phục voucher.
- **Hậu điều kiện và dữ liệu** Ghi lịch sử dùng/giữ/khôi phục. Tại sân chưa thu và hoàn một phần theo OQ-011.
- **Quy tắc** BR-011, BR-029, BR-030, BR-035, BR-044, BR-045.
- **Luồng chi tiết** WF-004, WF-012, WF-013, WF-014, WF-030.
- **Tiêu chí chấp nhận** AC-012, AC-013, AC-053, AC-054.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-023, DEC-024.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-011, OQ-012.

## FR-PAY-001 · Ghi nhận thanh toán

- **Mô tả** Online qua sandbox.
- **Tác nhân chính** Customer, Staff, Admin theo quyền, hệ thống.
- **Tiền điều kiện và kích hoạt** Có Order cần thu và phương thức phù hợp.
- **Hành vi kỳ vọng** Online qua sandbox. Tại sân tiền mặt/chuyển khoản xác minh. Xác nhận đúng đủ tiền một lần trên mỗi Order. Giữ online tối đa 15 phút và không qua giờ bắt đầu.
- **Luồng thay thế** Thử lại khi thất bại. Tiền đến muộn chuyển đối soát. Tại sân phải thu đủ trước check-in.
- **Ngoại lệ** Không cọc, thu một phần, trả góp hoặc xác nhận lại Booking hết giữ. Không nhân đôi khi nhận lại kết quả.
- **Hậu điều kiện và dữ liệu** Ghi lần thu, tham chiếu, bằng chứng và trạng thái riêng Booking.
- **Quy tắc** BR-012, BR-025, BR-031, BR-039, BR-045.
- **Luồng chi tiết** WF-004, WF-013, WF-014, WF-015, WF-016.
- **Tiêu chí chấp nhận** AC-014, AC-015, AC-032, AC-035, AC-054.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-018, DEC-019, DEC-024.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-006, OQ-007, OQ-012.

## FR-PAY-002 · Xét và ghi nhận hoàn tiền

- **Mô tả** Admin duyệt.
- **Tác nhân chính** Admin, Customer yêu cầu hủy, hệ thống đối soát.
- **Tiền điều kiện và kích hoạt** Có giao dịch thu gốc và căn cứ hủy/không cung cấp dịch vụ.
- **Hành vi kỳ vọng** Admin duyệt. Hủy trước ít nhất 24 giờ hoàn đủ; dưới 24 giờ hoặc no-show không hoàn. Không cung cấp sân/HLV hoàn phần dịch vụ bị ảnh hưởng. Chỉ ghi hoàn tất khi có bằng chứng thành công.
- **Luồng thay thế** Kết quả chưa rõ chờ đối soát và giữ giao dịch thu gốc.
- **Ngoại lệ** Không hoàn vượt số đủ điều kiện còn lại. Không ghi đè giao dịch gốc, không coi hoàn một phần là thu một phần.
- **Hậu điều kiện và dữ liệu** Lưu số hoàn, căn cứ, giao dịch gốc và bằng chứng; xử lý điểm/voucher riêng.
- **Quy tắc** BR-032, BR-043, BR-044, BR-046.
- **Luồng chi tiết** WF-010, WF-011, WF-013, WF-017, WF-030.
- **Tiêu chí chấp nhận** AC-043, AC-044, AC-052, AC-053, AC-055, AC-056, AC-058.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-022, DEC-023, DEC-024.
- **Ưu tiên** SHOULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-010, OQ-011, OQ-012.

## FR-EVENT-001 · Tổ chức giải đôi loại trực tiếp

- **Mô tả** Customer đăng ký đội hai người, mỗi người một đội/giải.
- **Tác nhân chính** Admin, Staff theo chi nhánh, Customer.
- **Tiền điều kiện và kích hoạt** Admin tạo giải của một chi nhánh và đặt giới hạn đội.
- **Hành vi kỳ vọng** Customer đăng ký đội hai người, mỗi người một đội/giải. Tự xác nhận hợp lệ nếu còn suất. Giải miễn phí, loại trực tiếp có BYE, lịch qua kiểm sân chung. Ghi điểm và đội thắng tiến vòng.
- **Luồng thay thế** Giải thưởng là mô tả. Sửa kết quả theo quyền và điều kiện.
- **Ngoại lệ** Không ghi đè trận sau đã chơi. Loại trừ vòng bảng, phí, phát giải, xếp hạng và giải liên chi nhánh.
- **Hậu điều kiện và dữ liệu** Giữ tình trạng đăng ký, lịch, kết quả và thay đổi.
- **Quy tắc** BR-003, BR-013, BR-017, BR-026, BR-027, BR-047.
- **Luồng chi tiết** WF-022, WF-023, WF-024, WF-025.
- **Tiêu chí chấp nhận** AC-022, AC-023, AC-024, AC-025, AC-036.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-025.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-013.

## FR-RULE-001 · Tra cứu luật chơi công khai

- **Mô tả** Hiển thị nội dung tĩnh về ghi điểm, giao bóng, non-volley và luật cơ bản.
- **Tác nhân chính** Guest, Customer, người đọc.
- **Tiền điều kiện và kích hoạt** Người đọc truy cập trang luật tiếng Việt.
- **Hành vi kỳ vọng** Hiển thị nội dung tĩnh về ghi điểm, giao bóng, non-volley và luật cơ bản. Ghi nguồn, ấn bản USA Pickleball.
- **Luồng thay thế** Cập nhật nội dung tĩnh sau đối chiếu ấn bản.
- **Ngoại lệ** Không CMS hoặc trọng tài tự động.
- **Hậu điều kiện và dữ liệu** Trang công khai không đòi đăng nhập.
- **Quy tắc** BR-014.
- **Luồng chi tiết** WF-028.
- **Tiêu chí chấp nhận** AC-028.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-026.
- **Ưu tiên** MUST.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-014.

## FR-REPORT-001 · Báo cáo theo quyền và chi nhánh

- **Mô tả** MUST báo cáo doanh thu ngày/tháng, theo chi nhánh, thực thu sau hoàn, lịch sân/Booking và số Booking theo trạng thái.
- **Tác nhân chính** Admin, Staff theo quyền.
- **Tiền điều kiện và kích hoạt** Có vai trò được cấp và kỳ/chi nhánh hợp lệ.
- **Hành vi kỳ vọng** MUST báo cáo doanh thu ngày/tháng, theo chi nhánh, thực thu sau hoàn, lịch sân/Booking và số Booking theo trạng thái. SHOULD công suất, doanh thu dịch vụ, giờ phổ biến, lịch HLV, tỷ lệ hủy/no-show.
- **Luồng thay thế** COULD khách hàng hàng đầu và thống kê voucher.
- **Ngoại lệ** Từ chối ngoài phạm vi. Không phân tích giải nâng cao, dự báo AI hoặc đồng nhất Booking xác nhận với tiền thu.
- **Hậu điều kiện và dữ liệu** Hiển thị dữ liệu theo kỳ, vai trò và chi nhánh. Phân biệt lượt đã thu, đã hoàn và đã phục vụ.
- **Quy tắc** BR-015.
- **Luồng chi tiết** WF-029.
- **Tiêu chí chấp nhận** AC-029.
- **Nguồn** Xác nhận Human Project Owner ngày 2026-12-06, DEC-027.
- **Ưu tiên** MUST cho nhóm báo cáo cốt lõi. Các nhóm mở rộng theo SHOULD và COULD.
- **Trạng thái** CONFIRMED cho quyết định chính. Chi tiết chưa duyệt theo OQ-015.

## Ranh giới giao dịch

| Khái niệm | Trách nhiệm |
| --- | --- |
| Order | Nhận diện giao dịch chung, ghi tổng tiền và giảm giá áp dụng. Cách gom buổi và điều chỉnh đơn đã thu chờ OQ-007. |
| Booking | Ghi phiên chơi, nhu cầu sân, lịch sử phân sân và trạng thái vận hành. |
| OrderItem | Ghi khoản sân/dịch vụ tính vào đơn, số lượng, đơn giá và căn cứ giá. |
| Invoice | Phản ánh chứng từ và giá trị đã ghi theo quy trình. Hình thức lưu độc lập chờ pha thiết kế. |
| Payment | Theo dõi từng lần thử thu, kết quả và hoàn nếu có. Chỉ một lần thu đủ thành công cho một Order theo ứng viên baseline. |

Trạng thái chơi và trạng thái tiền có vòng đời riêng. Các tên trên mô tả trách nhiệm nghiệp vụ.

## Quyền quản trị và ngoại lệ còn mở

Xem [ma trận tác nhân](03_ACTORS_AND_PERMISSIONS.md) để biết quyền đã duyệt và [ma trận OQ](08_OPEN_QUESTIONS.md) để biết cấu hình hoặc cách xử lý còn mở. Phương án thu gộp chuỗi và sửa số tiền Order đã thu của bản nháp trước không còn là phương án của baseline này.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
