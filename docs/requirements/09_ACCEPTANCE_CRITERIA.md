# Tiêu chí chấp nhận

- **Phiên bản** 0.3
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Xác định điều kiện kiểm chứng cho từng luồng.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

Các ví dụ có chính sách mở dùng cấu hình giả định đã được duyệt để kiểm tra hành vi. Chúng không xác lập công thức, ngưỡng hay điều khoản thương mại.

## AC-001 · Đăng ký và đăng nhập

- **Truy vết** FR-AUTH-001, WF-001.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-001. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Guest đăng ký bằng số điện thoại và mật khẩu, có email nhận OTP.
- **When** xác minh email, đăng nhập, rồi yêu cầu khôi phục bằng email đã xác minh.
- **Then** chỉ cấp kết quả khi dữ liệu đúng; không dùng SMS và không xác nhận quyền sở hữu số điện thoại dựa vào email OTP.

## AC-002 · Tìm lịch trống

- **Truy vết** FR-BOOK-002, WF-002.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-002, OQ-003. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** có một sân rảnh suốt khoảng hợp lệ trong giờ hoạt động.
- **When** khách tìm theo loại và số lượng.
- **Then** trả khả dụng mà không giữ sân; khoảng ngoài giờ hoặc sai bị từ chối.

## AC-003 · Đặt sân

- **Truy vết** FR-BOOK-001, WF-003.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-003, OQ-004. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** còn một suất và hai khách có cùng nhu cầu.
- **When** hai khách đồng thời xác nhận.
- **Then** tối đa một Booking xác nhận, đơn thành công có đúng mã Order và yêu cầu còn lại nhận lý do.

## AC-004 · Tự động phân sân

- **Truy vết** FR-BOOK-001, WF-004.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-003. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** có nhiều sân cùng loại rảnh toàn khoảng.
- **When** hệ thống giữ hoặc xác nhận Booking.
- **Then** phân đủ sân theo thứ tự định danh ổn định; chỉ hiện mã sân sau xác nhận.

## AC-005 · Đặt cho khách vãng lai

- **Truy vết** FR-BOOK-001, WF-005.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-001. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Staff được giao chi nhánh A và walk-in có tên, số điện thoại.
- **When** Staff đặt tại A rồi thử đặt ở chi nhánh B ngoài quyền.
- **Then** ghi một Booking walk-in và Order tại A không cần tài khoản; từ chối tại B.

## AC-006 · Tạo chuỗi đặt định kỳ

- **Truy vết** FR-REC-001, WF-006.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-005, OQ-006. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** chuỗi tuần có nhiều khung, trong đó một buổi xung đột.
- **When** khách loại hoặc thay buổi trùng và xác nhận các buổi còn lại.
- **Then** kiểm lại từng buổi chọn, sinh đúng một Booking và Order chính mỗi buổi; gửi lại không tạo trùng hoặc phục hồi buổi đã hủy.

## AC-007 · Tạo đơn chung

- **Truy vết** FR-ORDER-001, WF-007.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-007. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** một giao dịch Booking gồm phí sân và dịch vụ xác nhận, có thêm yêu cầu bán độc lập tại sân.
- **When** tác nhân lập các giao dịch.
- **Then** Booking và khoản trong Order chính dùng cùng mã; Order bán độc lập không cần Booking.

## AC-008 · Thuê vợt

- **Truy vết** FR-SERVICE-001, WF-008.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-007, OQ-008. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** khách yêu cầu vợt với số lượng hợp lệ.
- **When** Staff lần lượt thử tính thu trước xác nhận, sau đó xác nhận và ghi giao/trả.
- **Then** chặn thu khi chưa xác nhận; khi khả dụng, tính theo lượng và buổi và ghi trả, không ghi kho.

## AC-009 · Mua nước

- **Truy vết** FR-SERVICE-001, WF-009.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-007, OQ-008. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** khách chọn nước và giá theo lượng có hiệu lực.
- **When** Staff xác nhận khả dụng và thêm khoản.
- **Then** tính đúng giá theo lượng, từ chối thiếu giá hoặc chưa xác nhận; không ghi biến động kho.

## AC-010 · Đặt HLV theo giờ

- **Truy vết** FR-COACH-001, WF-010.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-009. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** có một HLV cùng chi nhánh đang rảnh và hai yêu cầu độc lập giao nhau.
- **When** hai khách đồng thời xác nhận cùng HLV.
- **Then** tối đa một lượt giao nhau được xác nhận.

## AC-011 · Cộng điểm

- **Truy vết** FR-LOYALTY-001, WF-011.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-010. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Customer có tài khoản đã trả 95.000 VND đủ điều kiện sau voucher.
- **When** dịch vụ hoàn tất và hệ thống nhận lặp sự kiện.
- **Then** cộng 9 điểm đúng một lần, truy được nguồn.

## AC-012 · Đổi điểm lấy voucher

- **Truy vết** FR-VOUCHER-001, WF-012.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-010. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Customer đủ điểm cho ưu đãi cấu hình.
- **When** gửi lặp cùng yêu cầu đổi.
- **Then** trừ điểm và cấp đúng một voucher; nếu cấp thất bại không trừ điểm.

## AC-013 · Áp dụng voucher

- **Truy vết** FR-VOUCHER-001, WF-013.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-011. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** hai Order chính đủ điều kiện và một Order không đủ điều kiện hoặc sẽ còn số phải thu 0.
- **When** các Order yêu cầu cùng voucher, hai Order hợp lệ cạnh tranh.
- **Then** chặn Order không đủ điều kiện và tối đa một Order giữ/ghi dùng đúng mốc; ghi dùng sau thu thành công.

## AC-014 · Thanh toán online

- **Truy vết** FR-PAY-001, WF-014.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-012. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** giữ online còn hiệu lực và Order chưa thu.
- **When** nhận thất bại rồi thử lại, nhận kết quả đủ tiền đúng tham chiếu và nhận lặp.
- **Then** lần lỗi không ghi đã thu; lần hợp lệ ghi thu đúng một lần và xác nhận Booking nếu đang giữ hợp lệ.

## AC-015 · Thanh toán tại sân

- **Truy vết** FR-PAY-001, WF-015.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-012. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Order tại sân chưa thu đủ và Staff đúng chi nhánh.
- **When** Staff ghi tiền mặt hoặc chuyển khoản đủ đã xác minh rồi gửi lại.
- **Then** ghi thu đủ một lần và cho xét check-in theo điều kiện; người ngoài quyền bị từ chối.

## AC-016 · Hủy booking

- **Truy vết** FR-BOOK-001, WF-016.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-004, OQ-012. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Booking đã thu, khách hủy trước giờ bắt đầu.
- **When** xét lần lượt trường hợp đúng 24 giờ và dưới 24 giờ trước giờ chơi.
- **Then** cả hai ghi hủy và giải phóng suất; đúng 24 giờ đủ điều kiện hoàn đủ, dưới 24 giờ không hoàn theo lý do khách.

## AC-017 · Đổi lịch

- **Truy vết** FR-BOOK-001, WF-017.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-004. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** đã có lịch cũ và sân đích vừa được đặt.
- **When** khách xác nhận đổi lịch.
- **Then** từ chối đổi và giữ lịch cũ, kể cả các dịch vụ bắt buộc đi cùng.

## AC-018 · Check-in

- **Truy vết** FR-BOOK-001, WF-018.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-003, OQ-004. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Booking đã hủy, chưa thu đủ tại sân hoặc Staff ngoài quyền.
- **When** Staff thử check-in.
- **Then** từ chối và không ghi giờ check-in.

## AC-019 · Check-out

- **Truy vết** FR-BOOK-001, WF-019.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-004. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** booking chưa check-in.
- **When** Staff thử check-out.
- **Then** từ chối và giữ trạng thái buổi.

## AC-020 · Xử lý no-show

- **Truy vết** FR-BOOK-001, WF-020.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-004. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** đã qua 15 phút từ giờ bắt đầu và khách chưa check-in.
- **When** Staff/Admin ghi no-show, đồng thời có yêu cầu check-in.
- **Then** chỉ một chuyển trạng thái hợp lệ thắng; nếu no-show thì giải phóng sân và không hoàn theo lý do no-show.

## AC-021 · Lên lịch bảo trì

- **Truy vết** FR-COURT-001, WF-021.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-003. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** sân đã có booking xác nhận.
- **When** người quản lý lên lịch bảo trì thường lệ chồng giờ.
- **Then** từ chối và giữ lịch đặt hiện hành.

## AC-022 · Tạo giải

- **Truy vết** FR-EVENT-001, WF-022.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-013. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Admin, Staff được giao chi nhánh và Customer.
- **When** mỗi người thử tạo giải rồi vận hành giải đã tạo.
- **Then** chỉ Admin tạo giải; Staff vận hành trong chi nhánh; Customer không tổ chức.

## AC-023 · Đăng ký giải

- **Truy vết** FR-EVENT-001, WF-023.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-013. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** giải còn một suất và có hai đội đôi hợp lệ, cùng một yêu cầu có người đã thuộc đội khác.
- **When** các đội gửi yêu cầu đồng thời.
- **Then** tự xác nhận tối đa một đội hợp lệ, từ chối người trùng đội.

## AC-024 · Sinh và xếp trận

- **Truy vết** FR-EVENT-001, WF-024.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-003, OQ-013. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** trận dự kiến chồng sân đã có Booking hiệu lực.
- **When** người tổ chức xếp trận loại trực tiếp có BYE.
- **Then** giữ Booking và chặn lịch trùng; BYE đi tiếp theo thể thức không lập trận sân thực.

## AC-025 · Ghi kết quả và kết thúc giải

- **Truy vết** FR-EVENT-001, WF-025.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-013. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** trận sau đã thi đấu sau khi nhận đội thắng vòng trước.
- **When** người có quyền sửa kết quả trận trước rồi thử ghi lặp kết quả đã lưu.
- **Then** không ghi đè trận đã đấu và không đưa đội thắng đi tiếp trùng.

## AC-026 · Cấu hình chi nhánh

- **Truy vết** FR-BRANCH-001, WF-026.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-002. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** việc đổi giờ hoạt động làm Booking đã xác nhận rơi ngoài giờ mới.
- **When** Admin lưu.
- **Then** từ chối cập nhật cho đến khi xử lý các lượt bị ảnh hưởng.

## AC-027 · Báo giá sân

- **Truy vết** FR-PRICE-001, WF-027.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-002. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** khung chơi đi qua hai khoảng giá và mọi block đều có cấu hình.
- **When** khách xác nhận đặt, rồi thử sau khi một block thiếu giá hoặc Admin cấu hình giá chồng.
- **Then** cộng đúng các block và giữ giá xác nhận; trường hợp thiếu giá không ghi đặt, cấu hình chồng bị từ chối.

## AC-028 · Tra cứu luật

- **Truy vết** FR-RULE-001, WF-028.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-014. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Guest chưa đăng nhập.
- **When** mở trang luật.
- **Then** đọc được nội dung tiếng Việt tĩnh về ghi điểm, giao bóng, non-volley và nguồn/ấn bản.

## AC-029 · Tra cứu báo cáo

- **Truy vết** FR-REPORT-001, WF-029.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-015. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** kỳ báo cáo có Booking, thu thành công, thu lỗi và hoàn thành công ở nhiều chi nhánh.
- **When** người có quyền chọn báo cáo trong và ngoài phạm vi.
- **Then** thực thu kỳ bằng thu thành công trừ hoàn thành công trong phạm vi; từ chối phạm vi ngoài quyền.

## AC-030 · Tình huống bổ sung

- **Truy vết** FR-REC-001, WF-006, WF-016.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-005. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** chuỗi có một buổi đã thu và đủ điều kiện hủy ít nhất 24 giờ trước giờ chơi.
- **When** khách hủy riêng buổi đó.
- **Then** giải phóng suất của buổi này, chuyển xét hoàn riêng cho Order tương ứng và giữ nguyên lịch/tiền các buổi khác.

## AC-031 · Tình huống bổ sung

- **Truy vết** FR-REC-001, WF-006, WF-016.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-005. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** chuỗi có buổi đã chơi, buổi đã hủy và buổi tương lai đủ điều kiện.
- **When** khách hủy chuỗi rồi gửi lại yêu cầu sinh.
- **Then** chỉ hủy buổi tương lai đủ điều kiện, không tái sinh buổi đã hủy.

## AC-032 · Tình huống bổ sung

- **Truy vết** FR-PAY-001, WF-014, WF-015.
- **Given** đơn chưa thu có tổng phải thu đã được xác định.
- **When** hệ thống nhận yêu cầu thu một phần, tạo đặt cọc hoặc ghi một kỳ trả góp.
- **Then** từ chối yêu cầu. Không ghi khoản thu một phần, đặt cọc hoặc trả góp. Số tiền đã thu và trạng thái thanh toán của Order giữ nguyên.

## AC-033 · Tình huống bổ sung

- **Truy vết** FR-AUTH-001, FR-BOOK-001, FR-ORDER-001, WF-001.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-001. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** Customer A có phiên hợp lệ nhưng không sở hữu Booking và Order của Customer B.
- **When** A truy cập trực tiếp từng bản ghi bằng mã định danh.
- **Then** từ chối và không trả dữ liệu của B.

## AC-034 · Tình huống bổ sung

- **Truy vết** FR-BOOK-001, WF-003.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-002. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** khách chọn giờ bắt đầu ở phút 15, hoặc chọn buổi chỉ 30 phút.
- **When** gửi đặt.
- **Then** từ chối và không giữ sân.

## AC-035 · Tình huống bổ sung

- **Truy vết** FR-PAY-001, WF-014, WF-016.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-012. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** đơn có lần thu đủ và khách chưa check-in.
- **When** hệ thống nhận thanh toán thành công.
- **Then** trạng thái tiền cập nhật, hệ thống không ghi check-in.

## AC-036 · Tình huống bổ sung

- **Truy vết** FR-EVENT-001, WF-023.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-013. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** giải miễn phí bản đầu đã được duyệt.
- **When** đội hợp lệ được xác nhận.
- **Then** không phát sinh khoản phải thu từ đăng ký.

## AC-037 · Tình huống bổ sung

- **Truy vết** FR-COACH-001, WF-010.
- **Điều kiện áp dụng** Chi tiết phụ thuộc OQ-009. Kiểm theo quyết định chính đã duyệt. Phần chưa chốt chỉ áp dụng khi có cấu hình và quyền được duyệt.
- **Given** lượt HLV đã xác nhận, khách được quyền đổi và HLV bị bận ở giờ mới.
- **When** khách xác nhận đổi lịch.
- **Then** từ chối lịch mới và giữ lịch, giá và trạng thái của lượt hiện hành.

## AC-038 · Tạo Booking thành công

- **Truy vết** FR-BOOK-001, WF-003.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-002, OQ-003, OQ-004, OQ-012.
- **Given** còn đủ sân và điều kiện giá cho yêu cầu hợp lệ.
- **When** khách gửi theo loại/số lượng, không nhập mã sân rồi gửi lặp.
- **Then** chỉ có một Booking và một Order chính; phân đủ sân và chỉ hiện mã sau xác nhận.

## AC-039 · Đổi lịch thành công

- **Truy vết** FR-BOOK-001, WF-017.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-004.
- **Given** Booking chưa thu hoặc đã thu mà giá mới giữ nguyên, còn đủ suất mới.
- **When** khách yêu cầu đổi trước giờ chơi.
- **Then** kiểm và giữ mới trước khi bỏ cũ; chưa thu tính lại giá; trường hợp đã thu cùng giá giữ nguyên số tiền.

## AC-040 · Check-in thành công

- **Truy vết** FR-BOOK-001, WF-018.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-003, OQ-004, OQ-012.
- **Given** lượt tại sân đã thu đủ, tới trước giờ 15 phút, sân còn đang được sử dụng hợp lệ.
- **When** Staff/Admin check-in.
- **Then** ghi check-in khi các điều kiện còn lại đáp ứng; chưa bàn giao sân khi chưa khả dụng.

## AC-041 · Bàn giao sân khi hết giờ

- **Truy vết** FR-BOOK-001, WF-019.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-004.
- **Given** buổi đã check-in và đến giờ kết thúc.
- **When** Staff/Admin xác nhận bàn giao.
- **Then** ghi giờ kết thúc, trả suất và không tạo gia hạn giữa buổi.

## AC-042 · Staff thao tác ngoài chi nhánh

- **Truy vết** FR-AUTH-001, FR-BOOK-001, WF-005, WF-018.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-001.
- **Given** Staff có phiên hợp lệ nhưng không được phân công chi nhánh B.
- **When** Staff thử tạo walk-in hoặc check-in tại B.
- **Then** từ chối cả hai thao tác và giữ nguyên Booking, lịch sân và dấu thời gian.

## AC-043 · Hoàn đúng giao dịch gốc

- **Truy vết** FR-PAY-002, WF-030.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-011, OQ-012.
- **Given** Admin duyệt khoản hoàn có giao dịch gốc và đủ điều kiện.
- **When** đối soát trước và sau khi có bằng chứng hoàn thành công.
- **Then** chỉ ghi hoàn tất khi có bằng chứng; giữ nguyên lần thu gốc.

## AC-044 · Chặn hoàn vượt trần

- **Truy vết** FR-PAY-002, WF-030.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-012.
- **Given** giao dịch có lịch sử thu và hoàn, khoản đề nghị làm tổng hoàn vượt số đã thu.
- **When** người xử lý gửi yêu cầu hoàn.
- **Then** từ chối và giữ nguyên số thực thu.

## AC-045 · Giờ đặt ngoài giờ hoạt động

- **Truy vết** FR-BRANCH-001, FR-BOOK-001, WF-003, WF-026.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-002.
- **Given** chi nhánh có giờ hoạt động đã cấu hình theo chính sách đã duyệt.
- **When** khách yêu cầu đặt có khoảng chơi vượt ngoài giờ hoạt động.
- **Then** từ chối yêu cầu và không giữ suất.

## AC-046 · Một buổi và nhiều sân

- **Truy vết** FR-BOOK-001, WF-003.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-004.
- **Given** hai khung chơi hợp lệ và nhu cầu gộp nhiều sân.
- **When** khách thử gộp sân khác loại hoặc khác chi nhánh trong cùng buổi.
- **Then** từ chối gộp không hợp lệ; hai khung khác nhau thuộc hai Booking.

## AC-047 · Ghi lượt thuê HLV hợp lệ

- **Truy vết** FR-COACH-001, FR-ORDER-001, WF-010.
- **Điều kiện áp dụng** Kịch bản dự kiến, phụ thuộc OQ-007, OQ-009.
- **Given** HLV được chọn cùng chi nhánh Booking, giá có hiệu lực, còn rảnh.
- **When** khách đặt 90 phút trong thời gian Booking.
- **Then** ghi lượt và tính giá từ các block 30 phút, liên kết khoản phí Order chung.

## AC-048 · Sân thay thế khi gặp sự cố

- **Truy vết** FR-BOOK-001, FR-COURT-001, WF-004, WF-021.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-003, OQ-004.
- **Given** Booking đã xác nhận phân sân A và sân A mất khả dụng.
- **When** Staff/Admin kiểm được sân B đúng loại, chi nhánh, giờ và rảnh.
- **Then** ghi thay thế có kiểm xung đột; khi không có sân phù hợp chuyển xử lý sự cố và xét hoàn dịch vụ bị ảnh hưởng.

## AC-049 · Giữ đủ hai sân

- **Truy vết** FR-BOOK-001, WF-003, WF-004.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-003.
- **Given** khách yêu cầu hai sân cùng loại nhưng chỉ còn một sân suốt khoảng.
- **When** hệ thống kiểm và giữ.
- **Then** từ chối xác nhận, không giữ sân lẻ, không tạo lượt đã xác nhận.

## AC-050 · Order dịch vụ sau thu

- **Truy vết** FR-ORDER-001, FR-SERVICE-001, WF-007, WF-008, WF-009.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-007, OQ-008.
- **Given** Booking có Order sân 300.000 VND đã thu.
- **When** khách thuê vợt 60.000 và mua nước 30.000 đã xác nhận.
- **Then** giữ nguyên Order đã thu; tạo Order dịch vụ mới 90.000 VND.

## AC-051 · Yêu cầu sân kèm HLV không khả dụng

- **Truy vết** FR-BOOK-001, FR-COACH-001, WF-003, WF-010.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-009.
- **Given** sân còn rảnh nhưng HLV được chọn đã bận, yêu cầu đặt chung.
- **When** khách gửi yêu cầu.
- **Then** không xác nhận một phần và không tự bỏ HLV.

## AC-052 · Điều chỉnh điểm khi hoàn

- **Truy vết** FR-LOYALTY-001, FR-PAY-002, WF-011, WF-030.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-010.
- **Given** Order đủ điều kiện đã cộng điểm và sau đó hoàn một khoản đã xác minh.
- **When** nhận lặp cùng kết quả hoàn.
- **Then** tính lại theo tiền đủ điều kiện còn lại và ghi điều chỉnh tối đa một lần khi thực hiện được; số dư thiếu chờ chính sách.

## AC-053 · Khôi phục voucher khi đủ điều kiện

- **Truy vết** FR-VOUCHER-001, FR-PAY-002, WF-013, WF-030.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-011.
- **Given** Order đã dùng voucher và đủ điều kiện hoàn toàn bộ, voucher còn hạn.
- **When** Admin ghi hoàn đã xác minh.
- **Then** khôi phục đúng voucher và không tự trả điểm đã đổi.

## AC-054 · Tiền đến sau hạn giữ

- **Truy vết** FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001, WF-014, WF-004, WF-013.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-012.
- **Given** giữ chỗ online đã hết hạn và đã giải phóng sân/voucher.
- **When** tiền đủ đến sau hạn.
- **Then** đưa vào đối soát, không khôi phục hoặc tự xác nhận Booking.

## AC-055 · Hoàn phần dịch vụ không cung cấp

- **Truy vết** FR-PAY-002, FR-COACH-001, WF-030, WF-010.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-012.
- **Given** cơ sở không cung cấp phần dịch vụ sân hoặc HLV đã thu.
- **When** Admin xét hoàn phần bị ảnh hưởng.
- **Then** ghi khoản đủ điều kiện và chỉ xác nhận hoàn tất khi có bằng chứng thành công.

## AC-056 · Đổi buổi đã thu khác giá

- **Truy vết** FR-BOOK-001, FR-PAY-002, WF-017, WF-030.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-004, OQ-012.
- **Given** Booking đã thu và phiên mới có giá khác.
- **When** khách yêu cầu đổi trước giờ bắt đầu.
- **Then** chuyển luồng hủy, xét hoàn và giao dịch mới theo chính sách; không sửa số đã thu hoặc giải phóng lịch cũ trước khi đủ điều kiện; chi tiết trong cửa sổ không hoàn chờ OQ-004.

## AC-057 · Khóa tài khoản có lịch tương lai

- **Truy vết** FR-AUTH-001, FR-BOOK-001, WF-001.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-001.
- **Given** Customer có tài khoản và Booking tương lai.
- **When** Admin khóa tài khoản.
- **Then** từ chối đăng nhập theo trạng thái khóa; kết quả đối với Booking tương lai vẫn chờ OQ-001.

## AC-058 · Chặn tổng hoàn vượt phần đủ điều kiện

- **Truy vết** FR-PAY-002, WF-030.
- **Điều kiện áp dụng** Áp dụng phần đã duyệt. Phần ngoại lệ chưa chốt tham chiếu OQ-012.
- **Given** đã thu đủ 120.000 VND, người xử lý đề nghị hoàn khiến tổng hoàn vượt phần đã thu đủ điều kiện.
- **When** Admin xét yêu cầu.
- **Then** từ chối số vượt, giữ nguyên lịch sử thu và số thực thu đã xác minh.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
