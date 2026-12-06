# Luồng nghiệp vụ

- **Phiên bản** 0.3
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Mô tả các luồng nghiệp vụ bằng văn bản.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

Các luồng diễn giải cách vận hành dự kiến. Khi bước phụ thuộc OQ, nghiệm thu chi tiết sau khi nhóm duyệt chính sách. Giữ trạng thái booking, trạng thái tài nguyên và trạng thái thanh toán độc lập.

## WF-001 · Đăng ký và đăng nhập

- **Yêu cầu** FR-AUTH-001, FR-BOOK-001, FR-ORDER-001.
- **Bắt đầu và hành động** Guest đăng ký hoặc khôi phục; Customer đăng nhập; Admin quản lý tài khoản.
- **Kiểm tra và quyết định** Đăng ký/đăng nhập bằng điện thoại và mật khẩu. Xác minh bằng OTP email, khôi phục qua email đã xác minh. Admin tạo Staff, gán một chi nhánh và khóa/mở tài khoản.
- **Thành công** Sau xác thực, kiểm quyền và chi nhánh mỗi thao tác. Walk-in qua người có quyền.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối khi không có quyền hoặc xác thực sai. Không OTP SMS. Tác động khóa lên lượt tương lai chờ OQ-001.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-001, AC-033, AC-057.

## WF-002 · Tìm lịch trống

- **Yêu cầu** FR-BOOK-002.
- **Bắt đầu và hành động** Khách chọn chi nhánh, loại, số lượng và giờ.
- **Kiểm tra và quyết định** Kiểm block 30 phút, tối thiểu 60 phút trong giờ, không qua đêm; đối chiếu lịch Booking, giải và bảo trì.
- **Thành công** Trả số sân rảnh suốt khoảng. Có thể đổi số lượng hoặc giờ.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không giữ suất khi tìm. Giờ sai hoặc ngoài giờ không trả suất có thể đặt.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-002.

## WF-003 · Đặt sân

- **Yêu cầu** FR-BOOK-001, FR-BRANCH-001, FR-COACH-001.
- **Bắt đầu và hành động** Customer hoặc Staff/Admin nhập nhu cầu theo loại và số lượng.
- **Kiểm tra và quyết định** Kiểm quyền, cửa sổ đặt trước, giá mọi block, sức chứa và HLV nếu yêu cầu chung. Giữ tài nguyên trong cùng giao dịch được bảo vệ.
- **Thành công** Online giữ rồi xác nhận khi thu được xác minh và giữ còn hiệu lực. Tại sân có thể xác nhận trước thu. Lập Order chính và hiện mã sân khi xác nhận.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Thiếu sân/HLV, thiếu giá hoặc tranh suất thì không giữ một phần. Lặp yêu cầu trả kết quả cũ.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-003, AC-034, AC-038, AC-045, AC-046, AC-049, AC-051.

## WF-004 · Tự động phân sân

- **Yêu cầu** FR-BOOK-001, FR-COURT-001, FR-PAY-001, FR-VOUCHER-001.
- **Bắt đầu và hành động** Hệ thống phân sân ở mốc giữ/xác nhận.
- **Kiểm tra và quyết định** Chọn theo thứ tự định danh ổn định. Mỗi sân cùng chi nhánh, loại và rảnh toàn khoảng.
- **Thành công** Ghi đủ sân hoặc không ghi sân nào. Nếu sân mất khả dụng, Staff/Admin điều phối sân thay thế phù hợp.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không đổi sân giữa buổi thông thường hoặc ghi đè lịch đang hiệu lực.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-004, AC-048, AC-049, AC-054.

## WF-005 · Đặt cho khách vãng lai

- **Yêu cầu** FR-BOOK-001, FR-AUTH-001.
- **Bắt đầu và hành động** Khách walk-in cung cấp tên và điện thoại, Staff hoặc Admin có quyền tiếp nhận.
- **Kiểm tra và quyết định** Xác minh chi nhánh, khả dụng, giá và điều kiện xác nhận.
- **Thành công** Tạo Booking/Order chính; không cần tạo tài khoản khách. Thu đủ tại sân trước check-in.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối khi ngoài quyền hoặc không đủ tài nguyên.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-005, AC-042.

## WF-006 · Tạo chuỗi đặt định kỳ

- **Yêu cầu** FR-REC-001.
- **Bắt đầu và hành động** Khách chọn lặp tuần, các thứ, khoảng và số sân, tối đa mặc định một tháng.
- **Kiểm tra và quyết định** Xem trước buổi và xung đột. Khách thay thế hoặc loại buổi xung đột; hệ thống kiểm lại các buổi chọn.
- **Thành công** Sinh buổi qua xác nhận. Mỗi buổi có Order chính, giá theo ngày/giờ, không giảm tự động. Có thể trả đủ tại sân từng Order.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không thu gộp, không tái sinh buổi đã hủy. Cách online cho nhiều buổi và giới hạn lịch xem OQ-005/006.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-006, AC-030, AC-031.

## WF-007 · Tạo đơn chung

- **Yêu cầu** FR-ORDER-001, FR-SERVICE-001.
- **Bắt đầu và hành động** Có Booking, dịch vụ bổ sung hoặc bán tại sân.
- **Kiểm tra và quyết định** Kiểm quyền và xem Order hiện tại đã thu hay chưa. Chốt khoản, giá, số lượng và voucher phù hợp.
- **Thành công** Lập một Order chính/Booking. Phí sân 300.000 VND đã thu giữ nguyên; thuê vợt 60.000 và nước 30.000 lập Order mới 90.000 VND.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không biến đơn đã thu thành thu thiếu. Bán dịch vụ độc lập tại sân được phép.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-007, AC-050.

## WF-008 · Thuê vợt

- **Yêu cầu** FR-SERVICE-001, FR-ORDER-001.
- **Bắt đầu và hành động** Khách chọn thuê vợt trước hoặc tại sân.
- **Kiểm tra và quyết định** Staff kiểm khả dụng thực tế, số lượng và đơn giá theo buổi.
- **Thành công** Ghi khoản đủ điều kiện, giao và ghi trả. Nếu Order chính đã thu thì dùng Order mới.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không thu khi chưa xác nhận được khả dụng; không suy ra tồn thời gian thực.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-008, AC-050.

## WF-009 · Mua nước

- **Yêu cầu** FR-SERVICE-001, FR-ORDER-001.
- **Bắt đầu và hành động** Khách chọn nước trước hoặc tại sân.
- **Kiểm tra và quyết định** Staff xác nhận khả dụng và giá theo số lượng.
- **Thành công** Ghi khoản xác nhận vào Order phù hợp. Dịch vụ sau thu dùng Order mới.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không ghi khoản thiếu giá hoặc chưa xác nhận phục vụ.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-009, AC-050.

## WF-010 · Đặt HLV theo giờ

- **Yêu cầu** FR-COACH-001, FR-ORDER-001, FR-BOOK-001, FR-PAY-002.
- **Bắt đầu và hành động** Khách chọn HLV cho Booking hoặc gửi yêu cầu cùng sân.
- **Kiểm tra và quyết định** Kiểm cùng chi nhánh, khoảng nằm trong buổi, tối thiểu 60 phút, giá giờ block 30 phút và lịch HLV.
- **Thành công** Ghi lượt HLV và khoản Order. Nếu chọn cùng sân thì xác nhận khi đủ cả hai.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Nếu HLV bận, giữ nguyên kết quả cũ và trả lựa chọn khác. Không tự bỏ HLV hoặc xác nhận một phần.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-010, AC-037, AC-047, AC-051, AC-055.

## WF-011 · Cộng điểm

- **Yêu cầu** FR-LOYALTY-001, FR-PAY-002.
- **Bắt đầu và hành động** Order đã thu và dịch vụ đã hoàn thành, hoặc có hoàn sau cộng điểm.
- **Kiểm tra và quyết định** Kiểm Customer có tài khoản, nguồn chưa ghi, khoản thực trả đủ điều kiện sau voucher.
- **Thành công** Cộng phần nguyên bằng số tiền đủ điều kiện chia 10.000 VND. Khi hoàn, tính lại phần đủ điều kiện còn lại.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Walk-in không nhận. Số dư thiếu do đã tiêu điểm chờ OQ-010.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-011, AC-052.

## WF-012 · Đổi điểm lấy voucher

- **Yêu cầu** FR-VOUCHER-001.
- **Bắt đầu và hành động** Customer chọn ưu đãi voucher.
- **Kiểm tra và quyết định** Kiểm ưu đãi Admin cấu hình, điểm đủ và yêu cầu chưa xử lý.
- **Thành công** Trừ điểm một lần và cấp voucher, mặc định hạn 30 ngày.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không chuyển nhượng, không hoàn điểm chỉ vì voucher hết hạn.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-012.

## WF-013 · Áp dụng voucher

- **Yêu cầu** FR-VOUCHER-001, FR-PAY-002, FR-BOOK-001, FR-PAY-001.
- **Bắt đầu và hành động** Customer áp voucher vào Order chính có phí sân.
- **Kiểm tra và quyết định** Kiểm sở hữu, hạn, điều kiện đơn, tối đa một voucher và số phải thu vẫn dương.
- **Thành công** Giữ khi chờ thu áp dụng, ghi dùng sau thu thành công. Thất bại/hết hạn trả giữ.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không ghi dùng lặp. Tại sân chưa thu và hoàn một phần chờ OQ-011.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-013, AC-053, AC-054.

## WF-014 · Thanh toán online

- **Yêu cầu** FR-PAY-001, FR-BOOK-001, FR-VOUCHER-001.
- **Bắt đầu và hành động** Customer chọn online sandbox.
- **Kiểm tra và quyết định** Giữ sân và voucher áp dụng tối đa 15 phút, không quá giờ bắt đầu. Kiểm tham chiếu, đúng đủ tiền và hiệu lực giữ.
- **Thành công** Thu xác minh đúng và giữ còn hạn thì ghi thu một lần và xác nhận Booking. Thất bại được thử lại khi đủ điều kiện.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Hết hạn giải phóng. Tiền muộn vào đối soát, không phục hồi Booking.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-014, AC-032, AC-035, AC-054.

## WF-015 · Thanh toán tại sân

- **Yêu cầu** FR-PAY-001.
- **Bắt đầu và hành động** Customer trả tại sân bằng tiền mặt/chuyển khoản xác minh.
- **Kiểm tra và quyết định** Staff/Admin có quyền kiểm đúng đơn và đủ số phải thu.
- **Thành công** Ghi đủ một lần. Booking tại sân có thể đã xác nhận, nhưng thu đủ trước check-in.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không ghi đặt cọc, thu một phần/trả góp hoặc thu trùng.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-015, AC-032.

## WF-016 · Hủy booking

- **Yêu cầu** FR-BOOK-001, FR-REC-001, FR-PAY-001.
- **Bắt đầu và hành động** Customer yêu cầu hủy trước giờ bắt đầu.
- **Kiểm tra và quyết định** Kiểm phạm vi, trạng thái, từng buổi nếu hủy chuỗi và căn cứ hoàn theo mốc 24 giờ.
- **Thành công** Giải phóng suất, lưu tình trạng hủy. Chuyển WF-030 nếu đủ căn cứ; hủy một buổi không hủy buổi khác.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Dưới 24 giờ hoặc no-show không hoàn theo lý do khách. Không cung cấp sân/HLV xét hoàn phần bị ảnh hưởng.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-016, AC-030, AC-031, AC-035.

## WF-017 · Đổi lịch

- **Yêu cầu** FR-BOOK-001, FR-PAY-002.
- **Bắt đầu và hành động** Khách yêu cầu đổi trước giờ bắt đầu.
- **Kiểm tra và quyết định** Kiểm và giữ đủ suất mới và tài nguyên liên quan trước khi bỏ lịch cũ.
- **Thành công** Chưa thu tính lại giá, đã thu cùng giá đổi trực tiếp. Đã thu khác giá theo hủy, xét hoàn, giao dịch mới.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Thất bại giữ lịch cũ. Xử lý khác giá trong cửa sổ không hoàn chờ OQ-004.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-017, AC-039, AC-056.

## WF-018 · Check-in

- **Yêu cầu** FR-BOOK-001, FR-AUTH-001.
- **Bắt đầu và hành động** Staff/Admin đúng phạm vi nhận khách trước hoặc đến giờ.
- **Kiểm tra và quyết định** Kiểm Booking đã xác nhận, cửa sổ sớm tối đa 15 phút, đủ tiền tại sân và sân sẵn sàng khi vào chơi.
- **Thành công** Ghi check-in hợp lệ; đến sớm không được chiếm sân chưa sẵn sàng.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối lượt không đủ điều kiện hoặc ngoài quyền; không ghi dấu thời gian sai.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-018, AC-040, AC-042.

## WF-019 · Check-out

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Staff/Admin nhận bàn giao lượt đã check-in.
- **Kiểm tra và quyết định** Kiểm đúng lượt và giờ kết thúc.
- **Thành công** Ghi check-out và trả suất. Hoàn thành phục vụ có thể kích hoạt xét điểm nếu đã thu.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối check-out sai trạng thái, không gia hạn giữa buổi ở bản đầu.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-019, AC-041.

## WF-020 · Xử lý no-show

- **Yêu cầu** FR-BOOK-001.
- **Bắt đầu và hành động** Qua 15 phút từ giờ bắt đầu và khách chưa check-in.
- **Kiểm tra và quyết định** Staff/Admin kiểm quyền và trạng thái tại thời điểm ghi.
- **Thành công** Ghi no-show và giải phóng sân.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Khi tranh với check-in chỉ ghi chuyển hợp lệ. No-show không hoàn.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-020.

## WF-021 · Lên lịch bảo trì

- **Yêu cầu** FR-COURT-001, FR-BOOK-001.
- **Bắt đầu và hành động** Người có quyền lập lịch bảo trì.
- **Kiểm tra và quyết định** Dùng cùng kiểm tra xung đột với Booking và giải.
- **Thành công** Ghi khi không ảnh hưởng lượt đã xác nhận; nếu sân sự cố điều phối phù hợp.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối ghi đè lịch. Nếu không phục vụ được, chuyển xét hoàn phần bị ảnh hưởng.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-021, AC-048.

## WF-022 · Tạo giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Admin tạo giải của một chi nhánh.
- **Kiểm tra và quyết định** Kiểm giới hạn đội, đôi hai người, loại trực tiếp và lịch phù hợp.
- **Thành công** Admin tạo/công bố; Staff vận hành trong chi nhánh.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không tạo giải liên chi nhánh hoặc thu phí tham gia.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-022.

## WF-023 · Đăng ký giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Customer nộp đội đôi khi giải mở.
- **Kiểm tra và quyết định** Kiểm mỗi người một đội trong giải, đúng hai người và còn suất.
- **Thành công** Tự xác nhận đội hợp lệ khi còn sức chứa. Ghi trạng thái riêng vòng đời đội.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Thiếu điều kiện/hết suất từ chối. Chi tiết định danh và rút đội chờ OQ-013.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-023, AC-036.

## WF-024 · Sinh và xếp trận

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Danh sách đội đủ điều kiện đã chốt.
- **Kiểm tra và quyết định** Xếp nhánh loại trực tiếp và BYE, kiểm xung đột sân/đội/người.
- **Thành công** Ghi trận và lịch sân dùng cùng nguồn kiểm tra với Booking và bảo trì.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Xếp lại khi trùng. Không ghi đè lịch đang hiệu lực.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-024.

## WF-025 · Ghi kết quả và kết thúc giải

- **Yêu cầu** FR-EVENT-001.
- **Bắt đầu và hành động** Người có quyền nhập điểm và đội thắng.
- **Kiểm tra và quyết định** Kiểm đúng trận và ảnh hưởng đến trận tiếp theo.
- **Thành công** Ghi kết quả và đưa đội thắng đi tiếp một lần, chốt giải khi đủ điều kiện.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Không sửa theo cách ghi đè trận sau đã thi đấu.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-025.

## WF-026 · Cấu hình chi nhánh

- **Yêu cầu** FR-BRANCH-001, FR-BOOK-001.
- **Bắt đầu và hành động** Admin cập nhật giờ hoạt động theo thứ.
- **Kiểm tra và quyết định** Kiểm hiệu lực ngày/thứ và các Booking đã xác nhận.
- **Thành công** Lưu giờ hợp lệ khi không ảnh hưởng lượt đã xác nhận. Ngày lễ dùng giờ bình thường.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối đổi giờ ảnh hưởng lượt đã xác nhận đến khi xử lý lượt đó.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-026, AC-045.

## WF-027 · Báo giá sân

- **Yêu cầu** FR-PRICE-001.
- **Bắt đầu và hành động** Admin cấu hình hoặc khách cần báo giá.
- **Kiểm tra và quyết định** Kiểm giá theo chi nhánh/loại/nhóm ngày/khung, từng block.
- **Thành công** Cộng các block, lưu giá khi xác nhận. Ngày lễ theo quy tắc bình thường.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối cấu hình chồng hoặc Booking thiếu block giá.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-027.

## WF-028 · Tra cứu luật

- **Yêu cầu** FR-RULE-001.
- **Bắt đầu và hành động** Guest mở trang luật.
- **Kiểm tra và quyết định** Trang tĩnh tiếng Việt, không cần xác thực.
- **Thành công** Hiện cách ghi điểm, giao bóng, non-volley, luật cơ bản cùng nguồn/ấn bản.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Nhóm xác minh ấn bản và nội dung trước phát hành.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-028.

## WF-029 · Tra cứu báo cáo

- **Yêu cầu** FR-REPORT-001.
- **Bắt đầu và hành động** Người có quyền chọn kỳ và chi nhánh.
- **Kiểm tra và quyết định** Kiểm vai trò, phạm vi, kỳ và nguồn số liệu.
- **Thành công** Tổng hợp nhóm MUST/SHOULD/COULD theo FR-REPORT-001. Thực thu ghi thu xác minh trừ hoàn thành công trong kỳ.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Từ chối ngoài chi nhánh/phạm vi. Không gộp lượt đã xác nhận với tiền đã thu.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-029.

## WF-030 · Xét và ghi nhận hoàn tiền

- **Yêu cầu** FR-PAY-002, FR-LOYALTY-001, FR-VOUCHER-001, FR-COACH-001, FR-BOOK-001.
- **Bắt đầu và hành động** Có căn cứ hoàn và giao dịch thu gốc.
- **Kiểm tra và quyết định** Admin duyệt theo lý do, thời gian, phần đủ điều kiện và số đã hoàn; kiểm bằng chứng thành công.
- **Thành công** Ghi hoàn riêng khi có bằng chứng. Hoàn đủ đủ điều kiện có thể khôi phục voucher còn hạn; điều chỉnh điểm theo phần còn đủ điều kiện.
- **Thay thế** Nếu lựa chọn ban đầu không áp dụng, chỉ dùng phương án đã duyệt theo FR và OQ liên quan.
- **Thất bại** Giữ thu gốc. Kết quả chưa rõ chờ đối soát; không ghi hoàn thành công khi thiếu chứng cứ.
- **Dữ liệu tạo/cập nhật và kết thúc** Lưu kết quả hoặc lý do từ chối và lịch sử nghiệp vụ liên quan. Kiểm trạng thái cuối theo tài liệu vòng đời nếu có.
- **Tiêu chí** AC-043, AC-044, AC-052, AC-053, AC-055, AC-056, AC-058.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
