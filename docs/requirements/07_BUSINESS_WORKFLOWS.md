# Luồng nghiệp vụ

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Mô tả các luồng nghiệp vụ bằng văn bản.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

Các luồng diễn giải cách vận hành dự kiến. Khi bước phụ thuộc OQ, nghiệm thu chi tiết sau khi nhóm duyệt chính sách. Giữ trạng thái booking, trạng thái tài nguyên và trạng thái thanh toán độc lập.

## WF-001 · Đăng ký và đăng nhập

- **Yêu cầu** FR-AUTH-001.
- **Bắt đầu và hành động** Khách chưa có phiên, chọn đăng ký hoặc đăng nhập.
- **Kiểm tra và quyết định** Kiểm tra dữ liệu bắt buộc, trùng định danh và thông tin xác thực.
- **Thành công** Tạo tài khoản Customer khi đăng ký hợp lệ, cấp phiên sau khi xác thực.
- **Thay thế** Khách có tài khoản dùng luồng đăng nhập.
- **Thất bại** Thông tin sai hoặc tài khoản không đủ điều kiện thì từ chối cấp phiên.
- **Dữ liệu tạo/cập nhật và kết thúc** Tạo hồ sơ khi đăng ký, cập nhật phiên khi đăng nhập. Kết thúc khi tài khoản hoặc phiên được xác nhận.
- **Tiêu chí** AC-001.

## WF-002 · Tìm lịch trống

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Khách nhập chi nhánh, loại sân, ngày và khung giờ.
- **Kiểm tra và quyết định** Kiểm tra giờ hoạt động, lịch chiếm sân, số lượng theo chính sách.
- **Thành công** Trả số suất đáp ứng cả khoảng yêu cầu.
- **Thay thế** Khách đổi loại hoặc giờ rồi tìm lại.
- **Thất bại** Thiếu cấu hình hoặc giờ sai thì nêu lỗi. Kết quả tìm không giữ chỗ.
- **Dữ liệu tạo/cập nhật và kết thúc** Không ghi lịch. Kết thúc khi trả kết quả tìm.
- **Tiêu chí** AC-002.

## WF-003 · Đặt sân

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Khách chọn khung giờ từ kết quả tìm và gửi yêu cầu.
- **Kiểm tra và quyết định** Kiểm tra lại sức chứa, giá, quyền, chính sách thanh toán và yêu cầu lặp.
- **Thành công** Ghi Booking cùng Order và bảo đảm đủ sức chứa trước khi báo xác nhận.
- **Thay thế** Chuyển hướng thanh toán khi phương thức đã được duyệt yêu cầu.
- **Thất bại** Nếu hai yêu cầu tranh suất cuối, chỉ một được xác nhận. Báo lịch đã đổi cho yêu cầu còn lại.
- **Dữ liệu tạo/cập nhật và kết thúc** Tạo đơn, booking, giá đã chốt, trạng thái và giữ suất theo chính sách. Không ghi dở nếu không đủ sức chứa.
- **Tiêu chí** AC-003.

## WF-004 · Tự động phân sân

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Đến mốc phân sân đã duyệt, hệ thống nhận Booking cần phân.
- **Kiểm tra và quyết định** Kiểm tra loại, chi nhánh, sân dùng được và khả dụng suốt khoảng chơi.
- **Thành công** Gán sân phù hợp và ghi lịch phân.
- **Thay thế** Phân khi xác nhận hoặc khi check-in tùy quyết định OQ-003.
- **Thất bại** Nếu sân lỗi, thử sân thay thế đủ điều kiện theo chính sách. Nếu thiếu, chuyển xử lý ngoại lệ.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi sân, thời gian phân và lịch sử thay đổi. Kết thúc khi đủ sân hoặc ghi nhận cần xử lý.
- **Tiêu chí** AC-004.

## WF-005 · Đặt cho khách vãng lai

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Khách đến cơ sở, Staff nhận nhu cầu.
- **Kiểm tra và quyết định** Kiểm tra phạm vi chi nhánh, dữ liệu khách tối thiểu, khả dụng và giá.
- **Thành công** Tạo đơn và booking cho khách vãng lai theo quy trình đặt sân.
- **Thay thế** Dùng tài khoản có sẵn khi khách chọn và xác định đúng chủ thể.
- **Thất bại** Từ chối đặt khi thiếu sân hoặc Staff ngoài phạm vi.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi thông tin khách theo chính sách, nguồn walk-in và người thao tác. Kết thúc khi trả mã đặt.
- **Tiêu chí** AC-005.

## WF-006 · Tạo chuỗi đặt định kỳ

- **Yêu cầu** FR-REC-001.
- **Bắt đầu và hành động** Khách nhập kỳ lặp, các thứ và các khoảng giờ.
- **Kiểm tra và quyết định** Sinh các ngày thực tế trong kỳ, đối chiếu lịch, giá và yêu cầu lặp.
- **Thành công** Trình bày từng buổi, tổng giá và xung đột trước khi xác nhận. Tạo chuỗi và các buổi theo chính sách đã duyệt.
- **Thay thế** Đề xuất sân cùng loại hoặc giờ khác. Nếu được duyệt cho xác nhận một phần, khách xác nhận lại danh sách.
- **Thất bại** Thiếu chính sách thu tiền hoặc xử lý xung đột thì dừng xác nhận. Gửi lại cùng yêu cầu không sinh lại buổi đã xử lý.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi mẫu lặp, buổi gốc, lịch và giá từng buổi. Kết thúc khi trả kết quả từng buổi.
- **Tiêu chí** AC-006.

## WF-007 · Tạo đơn chung

- **Yêu cầu** FR-ORDER-001.
- **Bắt đầu và hành động** Có booking hoặc giao dịch dịch vụ độc lập đã được cho phép.
- **Kiểm tra và quyết định** Kiểm tra chủ thể, chi nhánh, khoản mua, voucher và giá.
- **Thành công** Cấp mã Order và liên kết booking, khoản mua cùng mã. Tính tổng theo giá và giảm giá áp dụng.
- **Thay thế** Thêm khoản mua vào đơn tại trạng thái được phép.
- **Thất bại** Từ chối thay đổi trái trạng thái hoặc chưa có chính sách điều chỉnh đơn đã thu.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi các khoản, giảm giá, tổng và trạng thái. Chứng từ nếu phát hành phản ánh giao dịch theo chính sách.
- **Tiêu chí** AC-007.

## WF-008 · Thuê vợt

- **Yêu cầu** FR-SERVICE-001.
- **Bắt đầu và hành động** Khách hoặc Staff chọn loại, số lượng và khoảng thuê.
- **Kiểm tra và quyết định** Kiểm tra mục đang phục vụ, giá và khả dụng nếu quy tắc số lượng được duyệt.
- **Thành công** Ghi khoản thuê vào đơn. Staff ghi giao và trả khi phát sinh.
- **Thay thế** Thay số lượng hoặc loại trước khi xác nhận.
- **Thất bại** Từ chối số lượng không hợp lệ hoặc vượt khả dụng đã cấu hình.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi khoản thuê, giờ và trạng thái giao/trả. Kết thúc khi ghi trả hoặc chuyển ngoại lệ.
- **Tiêu chí** AC-008.

## WF-009 · Mua nước

- **Yêu cầu** FR-SERVICE-001.
- **Bắt đầu và hành động** Khách hoặc Staff chọn đồ uống và số lượng.
- **Kiểm tra và quyết định** Kiểm tra danh mục, giá, khả dụng theo OQ-008 và điều kiện gắn đơn.
- **Thành công** Thêm khoản mua vào đơn và ghi nhận phục vụ nếu áp dụng.
- **Thay thế** Chọn mục khác khi hết phục vụ.
- **Thất bại** Từ chối ghi khoản nếu giá thiếu hoặc đơn không cho phép thêm.
- **Dữ liệu tạo/cập nhật và kết thúc** Cập nhật khoản mua và tổng đơn. Kết thúc khi xác nhận khoản mua.
- **Tiêu chí** AC-009.

## WF-010 · Đặt HLV theo giờ

- **Yêu cầu** FR-COACH-001.
- **Bắt đầu và hành động** Khách chọn giờ, địa điểm và nhu cầu.
- **Kiểm tra và quyết định** Kiểm tra khả dụng HLV, giá, quan hệ với booking sân và lịch xung đột.
- **Thành công** Xác nhận HLV phù hợp và ghi khoản dịch vụ vào Order theo chính sách.
- **Thay thế** Chọn HLV hoặc giờ khác. Đổi lịch cần kiểm tra lại sân liên quan và HLV.
- **Thất bại** Lịch trùng hoặc thiếu cấu hình thì dừng. Hủy hoặc đổi không thành công giữ lịch hiện tại.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi lượt thuê, HLV, giá, lịch và thay đổi. Kết thúc khi xác nhận hoặc ghi trạng thái hủy.
- **Tiêu chí** AC-010.

## WF-011 · Cộng điểm

- **Yêu cầu** FR-LOYALTY-001.
- **Bắt đầu và hành động** Giao dịch đạt mốc xét điểm đã duyệt.
- **Kiểm tra và quyết định** Kiểm tra đối tượng, công thức, ngưỡng và điểm đã ghi từ sự kiện nguồn.
- **Thành công** Ghi điểm và cập nhật số dư một lần.
- **Thay thế** Giao dịch không đủ điều kiện kết thúc với số dư cũ.
- **Thất bại** Thiếu cấu hình thì chưa cộng. Khi hoàn, áp dụng điều chỉnh nếu đã có chính sách.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi biến động gắn giao dịch nguồn. Kết thúc khi đối soát được số dư.
- **Tiêu chí** AC-011.

## WF-012 · Đổi điểm lấy voucher

- **Yêu cầu** FR-VOUCHER-001.
- **Bắt đầu và hành động** Customer chọn phần thưởng.
- **Kiểm tra và quyết định** Kiểm tra ngưỡng, điểm khả dụng, trạng thái yêu cầu và điều kiện phát hành.
- **Thành công** Trừ điểm và cấp voucher trong cùng thao tác nghiệp vụ.
- **Thay thế** Chọn phần thưởng khác nếu điểm thiếu.
- **Thất bại** Yêu cầu gửi lại không trừ thêm điểm. Khi cấp thất bại, giữ nguyên điểm.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi giao dịch điểm và voucher. Kết thúc khi khách nhận kết quả đổi.
- **Tiêu chí** AC-012.

## WF-013 · Áp dụng voucher

- **Yêu cầu** FR-VOUCHER-001.
- **Bắt đầu và hành động** Có Order ở trạng thái được áp voucher.
- **Kiểm tra và quyết định** Kiểm tra quyền sử dụng, phạm vi, hạn, giới hạn và khả năng kết hợp đã cấu hình.
- **Thành công** Tính lại tổng đơn và ghi trạng thái sử dụng theo mốc được duyệt.
- **Thay thế** Khách bỏ hoặc đổi voucher nếu đơn còn cho phép.
- **Thất bại** Từ chối voucher không hợp lệ. Tranh voucher lượt cuối chỉ một đơn được ghi sử dụng.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi giảm giá và liên kết voucher. Khi hủy hoặc hoàn, xử lý theo OQ-011.
- **Tiêu chí** AC-013.

## WF-014 · Thanh toán online

- **Yêu cầu** FR-PAY-001.
- **Bắt đầu và hành động** Customer chọn phương thức online đã được duyệt.
- **Kiểm tra và quyết định** Kiểm tra mã đơn, tổng phải thu, tham chiếu, tình trạng giữ chỗ và kết quả thanh toán.
- **Thành công** Ghi một lần thu đủ thành công và cập nhật trạng thái tiền.
- **Thay thế** Kết quả chưa rõ thì chờ đối soát. Tiền đến muộn đi luồng ngoại lệ đã duyệt.
- **Thất bại** Thu thất bại hoặc phản hồi sai số tiền không đánh dấu đã trả. Phản hồi lặp không thu lần hai.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi lần thanh toán và kết quả. Kết thúc khi xác nhận đã thu, thất bại hoặc chờ xử lý.
- **Tiêu chí** AC-014.

## WF-015 · Thanh toán tại sân

- **Yêu cầu** FR-PAY-001.
- **Bắt đầu và hành động** Staff nhận tiền cho đơn còn phải thu tại chi nhánh mình.
- **Kiểm tra và quyết định** Kiểm tra quyền, đơn, số phải thu và lần thu thành công trước đó.
- **Thành công** Ghi đầy đủ số tiền và xác nhận đã thu.
- **Thay thế** Nếu chưa nhận đủ, đơn tiếp tục chờ theo chính sách.
- **Thất bại** Thiếu quyền hoặc đơn đã thu thì từ chối ghi thêm khoản thu.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi người thu, phương thức, tiền và thời điểm. Kết thúc khi đối soát được đơn.
- **Tiêu chí** AC-015.

## WF-016 · Hủy booking

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Chủ booking hoặc Staff hợp lệ yêu cầu hủy.
- **Kiểm tra và quyết định** Kiểm tra quyền, trạng thái, thời hạn và chính sách xử lý tiền.
- **Thành công** Ghi hủy, giải phóng suất và chuyển hoàn tiền nếu đủ điều kiện. Hủy chuỗi áp dụng theo danh sách buổi đủ điều kiện.
- **Thay thế** Với chuỗi, khách chọn một buổi hoặc toàn chuỗi và xem tác động trước khi xác nhận.
- **Thất bại** Từ chối chuyển trạng thái sai. Thiếu chính sách hoàn thì đưa khoản tiền vào xử lý theo quyết định đã duyệt.
- **Dữ liệu tạo/cập nhật và kết thúc** Giữ lịch sử hủy và liên kết giao dịch hoàn nếu phát sinh. Kết thúc khi trả kết quả từng buổi.
- **Tiêu chí** AC-016.

## WF-017 · Đổi lịch

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Khách hoặc Staff chọn buổi và giờ thay thế.
- **Kiểm tra và quyết định** Kiểm tra lịch mới, giá, quyền, thời hạn và phụ thuộc vợt/HLV.
- **Thành công** Xác nhận lịch mới rồi giải phóng lịch cũ trong cùng thao tác nghiệp vụ.
- **Thay thế** Đề xuất sân khác cùng loại hoặc chọn giờ khác.
- **Thất bại** Nếu lịch mới không đủ hoặc dịch vụ buộc đi cùng không đáp ứng, giữ lịch cũ.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi lịch mới, lịch sử giá, định danh buổi gốc của chuỗi. Kết thúc khi trả kết quả đổi.
- **Tiêu chí** AC-017.

## WF-018 · Check-in

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Khách đến chi nhánh, Staff tra mã đặt.
- **Kiểm tra và quyết định** Kiểm tra đúng chi nhánh, trạng thái, khung giờ và điều kiện thu tiền đã duyệt.
- **Thành công** Ghi khách đã đến. Nếu dùng phương án phân tại check-in, hoàn thành phân sân trước khi bàn giao.
- **Thay thế** Điều phối sân thay thế khi được phép.
- **Thất bại** Từ chối check-in đã hủy, sai chi nhánh hoặc không thể bàn giao sân.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi thời điểm và người check-in. Kết thúc khi bàn giao sân hoặc chuyển ngoại lệ.
- **Tiêu chí** AC-018.

## WF-019 · Check-out

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Buổi đang chơi, Staff tiếp nhận bàn giao.
- **Kiểm tra và quyết định** Kiểm tra trạng thái, giờ kết thúc và dịch vụ đang giao.
- **Thành công** Ghi kết thúc buổi, đối chiếu vợt trả và số tiền theo Order.
- **Thay thế** Nếu còn khoản phải thu, xử lý theo điều kiện kết thúc đã duyệt.
- **Thất bại** Lượt chưa check-in hoặc đã kết thúc không được ghi check-out lần nữa.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi thời điểm và người check-out, cập nhật dịch vụ. Kết thúc khi ghi trạng thái buổi.
- **Tiêu chí** AC-019.

## WF-020 · Xử lý no-show

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Đến mốc chờ đã duyệt, khách chưa check-in.
- **Kiểm tra và quyết định** Kiểm tra thời gian, trạng thái hiện tại và quyền Staff.
- **Thành công** Ghi no-show và giải phóng lịch theo chính sách.
- **Thay thế** Nếu khách đã check-in trước lúc xác nhận thì tiếp tục buổi.
- **Thất bại** Nếu check-in và no-show xảy ra đồng thời, chỉ một chuyển trạng thái hợp lệ được ghi.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi người xử lý và thời điểm. Tiền, voucher và điểm xử lý theo chính sách liên quan.
- **Tiêu chí** AC-020.

## WF-021 · Lên lịch bảo trì

- **Yêu cầu** FR-COURT-001.
- **Bắt đầu và hành động** Người có quyền chọn sân và khoảng bảo trì.
- **Kiểm tra và quyết định** Kiểm tra lịch đặt sân, lịch giải và trạng thái sân.
- **Thành công** Ghi khung bảo trì và giảm khả dụng tương ứng.
- **Thay thế** Nếu sân hỏng đột xuất, đánh dấu không thể phục vụ và xử lý các lượt bị ảnh hưởng theo quyết định.
- **Thất bại** Trùng lịch đã xác nhận thì từ chối ghi bảo trì thường lệ.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi thời gian, trạng thái và lịch sử sự cố nếu có. Kết thúc khi cập nhật lịch hoặc chuyển điều phối.
- **Tiêu chí** AC-021.

## WF-022 · Tạo giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Chủ cơ sở hoặc quản lý được ủy quyền nhập cấu hình giải.
- **Kiểm tra và quyết định** Kiểm tra quyền, khung giải, hạn đăng ký, giới hạn đội và cấu hình bắt buộc.
- **Thành công** Tạo giải và công bố cửa sổ đăng ký theo cấu hình được duyệt.
- **Thay thế** Lưu nháp trước khi công bố.
- **Thất bại** Từ chối tổ chức từ Customer hoặc Staff chưa được ủy quyền.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi cấu hình, người tổ chức và trạng thái. Kết thúc khi lưu nháp hoặc công bố.
- **Tiêu chí** AC-022.

## WF-023 · Đăng ký giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Giải đang mở, Customer nộp danh sách đội.
- **Kiểm tra và quyết định** Kiểm tra hạn, điều kiện thành viên, trùng người và số đội khả dụng.
- **Thành công** Nhận và xác nhận theo cơ chế đã duyệt. Ghi đội, thành viên và kết quả.
- **Thay thế** Nếu cần duyệt thủ công, giữ trạng thái chờ theo quy định tính suất.
- **Thất bại** Quá hạn, trùng hoặc hết suất thì từ chối. Hai đội tranh suất cuối không thể cùng được xác nhận.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi lịch sử đăng ký. Kết thúc khi trả trạng thái đội.
- **Tiêu chí** AC-023.

## WF-024 · Sinh và xếp trận

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Đóng đăng ký và đã chốt đội.
- **Kiểm tra và quyết định** Kiểm tra thể thức, cấu hình BYE, lịch sân, đội và thành viên.
- **Thành công** Sinh cặp đấu loại trực tiếp theo ứng viên baseline. Ghi lượt đi tiếp do BYE và lịch các trận thực tế.
- **Thay thế** Đổi giờ hoặc sân khi có xung đột.
- **Thất bại** Thiếu quy tắc xếp cặp hoặc không đủ sân thì dừng công bố phần bị ảnh hưởng.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi bracket, suất BYE, lịch trận và lịch chiếm sân. Kết thúc khi lịch đã sẵn sàng công bố.
- **Tiêu chí** AC-024.

## WF-025 · Ghi kết quả và kết thúc giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Trận có đủ đối thủ và ở trạng thái được nhập kết quả.
- **Kiểm tra và quyết định** Kiểm tra quyền, kết quả hợp lệ và trạng thái trận kế tiếp.
- **Thành công** Ghi kết quả, đưa đội thắng vào đúng suất. Khi chung kết hợp lệ, ghi đội vô địch và trạng thái hoàn tất.
- **Thay thế** Sửa kết quả theo quy trình được duyệt nếu chưa ảnh hưởng hoặc đã xử lý trận sau.
- **Thất bại** Từ chối kết quả lặp, sai đối thủ hoặc thay đổi trái trạng thái.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi kết quả, người nhập và lịch sử. Kết thúc khi cập nhật vòng sau hoặc hoàn tất giải.
- **Tiêu chí** AC-025.

## WF-026 · Cấu hình chi nhánh

- **Yêu cầu** FR-BRANCH-001.
- **Bắt đầu và hành động** Admin mở hồ sơ chi nhánh.
- **Kiểm tra và quyết định** Kiểm tra dữ liệu bắt buộc và ảnh hưởng đến lịch đã xác nhận.
- **Thành công** Lưu chi nhánh và giờ hoạt động hợp lệ.
- **Thay thế** Giữ giờ hiện tại khi đổi giờ ảnh hưởng lịch đã đặt, chờ xử lý.
- **Thất bại** Từ chối giờ không hợp lệ hoặc truy cập thiếu quyền.
- **Dữ liệu tạo/cập nhật và kết thúc** Ghi cấu hình và hiệu lực. Kết thúc khi công bố hoặc lưu nháp.
- **Tiêu chí** AC-026.

## WF-027 · Báo giá sân

- **Yêu cầu** FR-PRICE-001.
- **Bắt đầu và hành động** Có yêu cầu hợp lệ cần báo giá.
- **Kiểm tra và quyết định** Tra cấu hình hiệu lực cho từng phần khung chơi theo chính sách duyệt.
- **Thành công** Cộng tiền theo các mức áp dụng và ghi giá chốt khi giao dịch xác nhận.
- **Thay thế** Tính lại báo giá khi khách đổi thời gian.
- **Thất bại** Thiếu hoặc trùng cấu hình thì không tự đặt giá.
- **Dữ liệu tạo/cập nhật và kết thúc** Trả báo giá, lưu lịch sử giá khi chốt. Kết thúc khi trả giá hoặc báo thiếu cấu hình.
- **Tiêu chí** AC-027.

## WF-028 · Tra cứu luật

- **Yêu cầu** FR-RULE-001.
- **Bắt đầu và hành động** Người dùng mở mục luật.
- **Kiểm tra và quyết định** Kiểm tra có nội dung sẵn để hiển thị.
- **Thành công** Hiển thị nội dung và nguồn phù hợp.
- **Thay thế** Đọc các mục luật đang có.
- **Thất bại** Báo nội dung chưa sẵn sàng khi chưa biên soạn.
- **Dữ liệu tạo/cập nhật và kết thúc** Không cần ghi dữ liệu khi đọc. Kết thúc khi hiển thị.
- **Tiêu chí** AC-028.

## WF-029 · Tra cứu báo cáo

- **Yêu cầu** FR-REPORT-001.
- **Bắt đầu và hành động** Admin chọn kỳ báo cáo được hỗ trợ.
- **Kiểm tra và quyết định** Kiểm tra quyền, phạm vi và khoảng thời gian.
- **Thành công** Tổng hợp lịch và thực thu theo chỉ số được duyệt.
- **Thay thế** Trả kết quả rỗng nếu kỳ không có giao dịch.
- **Thất bại** Từ chối phạm vi ngoài quyền hoặc bộ lọc sai.
- **Dữ liệu tạo/cập nhật và kết thúc** Đọc dữ liệu nguồn, không sửa giao dịch. Kết thúc khi hiển thị báo cáo.
- **Tiêu chí** AC-029.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
