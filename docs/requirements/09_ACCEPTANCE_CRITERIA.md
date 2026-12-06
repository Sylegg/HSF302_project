# Tiêu chí chấp nhận

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Xác định điều kiện kiểm chứng cho từng luồng.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

Các ví dụ có chính sách mở dùng cấu hình giả định đã được duyệt để kiểm tra hành vi. Chúng không xác lập công thức, ngưỡng hay điều khoản thương mại.

## AC-001 · Đăng ký và đăng nhập

- **Truy vết** FR-AUTH-001, WF-001.
- **Given** khách chưa có tài khoản và cung cấp thông tin hợp lệ.
- **When** khách đăng ký rồi đăng nhập với thông tin đúng.
- **Then** tạo một tài khoản và cấp phiên. Định danh trùng hoặc thông tin xác thực sai không cấp phiên.

## AC-002 · Tìm lịch trống

- **Truy vết** FR-BOOK-001, WF-002.
- **Given** còn một sân loại yêu cầu suốt khoảng nằm trong giờ hoạt động.
- **When** khách tìm lịch.
- **Then** trả khả dụng cho khoảng đó và không giữ suất. Nhập giờ kết thúc trước giờ bắt đầu trả lỗi.

## AC-003 · Đặt sân

- **Truy vết** FR-BOOK-001, WF-003.
- **Given** còn một suất và hai khách có cùng nhu cầu.
- **When** hai khách đồng thời xác nhận.
- **Then** tối đa một Booking xác nhận, đơn thành công có đúng mã Order và yêu cầu còn lại nhận lý do.

## AC-004 · Tự động phân sân

- **Truy vết** FR-BOOK-001, WF-004.
- **Given** booking đã tới mốc phân sân được duyệt và có sân cùng loại còn trống.
- **When** hệ thống phân sân.
- **Then** ghi sân thuộc đúng chi nhánh, đủ suốt khung giờ và không đè lịch đã có.

## AC-005 · Đặt cho khách vãng lai

- **Truy vết** FR-BOOK-001, WF-005.
- **Given** Staff thuộc chi nhánh A và đã cấu hình walk-in.
- **When** Staff tạo booking tại A rồi thử thao tác tương tự ở B ngoài quyền.
- **Then** lượt hợp lệ được ghi nguồn walk-in và thao tác ngoài quyền bị từ chối.

## AC-006 · Tạo chuỗi đặt định kỳ

- **Truy vết** FR-REC-001, WF-006.
- **Given** có kỳ lặp hợp lệ theo chính sách đã duyệt và một buổi từng được ghi cho cùng yêu cầu.
- **When** khách gửi lại yêu cầu.
- **Then** không sinh trùng, phản hồi chỉ rõ kết quả từng buổi và mọi xung đột chưa giải quyết.

## AC-007 · Tạo đơn chung

- **Truy vết** FR-ORDER-001, WF-007.
- **Given** booking có khoản sân và khách thêm dịch vụ hợp lệ vào giao dịch.
- **When** hệ thống xác nhận các khoản.
- **Then** Booking và các khoản dùng cùng mã Order, tổng phản ánh các khoản hợp lệ.

## AC-008 · Thuê vợt

- **Truy vết** FR-SERVICE-001, WF-008.
- **Given** vợt được phép thuê và đơn cho phép thêm khoản.
- **When** khách đặt số lượng hợp lệ rồi Staff ghi giao/trả.
- **Then** đơn chứa khoản thuê đúng số lượng và có lịch sử giao/trả. Số lượng âm bị từ chối.

## AC-009 · Mua nước

- **Truy vết** FR-SERVICE-001, WF-009.
- **Given** đã cấu hình nước phục vụ và giá.
- **When** Staff thêm đồ uống vào Order hợp lệ.
- **Then** cập nhật khoản mua và tổng đơn theo giá. Nếu thiếu giá thì không tạo khoản.

## AC-010 · Đặt HLV theo giờ

- **Truy vết** FR-COACH-001, WF-010.
- **Given** HLV đã có lượt xác nhận trong khoảng đang xét.
- **When** khách khác chọn HLV đó trong khoảng giao nhau.
- **Then** không tạo hai lượt xác nhận trùng nhau và giữ lượt cũ.

## AC-011 · Cộng điểm

- **Truy vết** FR-LOYALTY-001, WF-011.
- **Given** giao dịch đạt điều kiện tích điểm được duyệt.
- **When** sự kiện nguồn được chuyển đến hai lần.
- **Then** số dư chỉ tăng một lần và truy về đúng giao dịch nguồn.

## AC-012 · Đổi điểm lấy voucher

- **Truy vết** FR-VOUCHER-001, WF-012.
- **Given** khách đủ điểm theo ngưỡng đã duyệt cho một voucher.
- **When** hai bản sao cùng yêu cầu đổi được xử lý.
- **Then** chỉ cấp một voucher và trừ điểm một lần. Nếu phát hành thất bại không trừ điểm.

## AC-013 · Áp dụng voucher

- **Truy vết** FR-VOUCHER-001, WF-013.
- **Given** voucher còn một lượt theo cấu hình.
- **When** hai đơn hợp lệ đồng thời ghi nhận sử dụng.
- **Then** tối đa một đơn được ghi sử dụng, đơn còn lại nhận lỗi rõ ràng.

## AC-014 · Thanh toán online

- **Truy vết** FR-PAY-001, WF-014.
- **Given** Order chưa thu và phương thức online đã được chọn.
- **When** xử lý kết quả thất bại rồi một lần thu đủ hợp lệ được gửi lặp.
- **Then** lần thất bại không đổi đơn thành đã trả, lần đủ tiền chỉ được ghi thành công một lần.

## AC-015 · Thanh toán tại sân

- **Truy vết** FR-PAY-001, WF-015.
- **Given** Order phải thu tại chi nhánh A.
- **When** Staff được phân công tại A ghi nhận đủ tiền rồi gửi lại cùng lần thu.
- **Then** ghi một lần thu thành công. Staff ngoài quyền không thể ghi khoản thu.

## AC-016 · Hủy booking

- **Truy vết** FR-BOOK-001, WF-016.
- **Given** booking được phép hủy và đã có chính sách xử lý tiền.
- **When** chủ booking xác nhận hủy.
- **Then** ghi lịch sử hủy, giải phóng suất và áp chính sách. Nếu hoàn, tổng hoàn không vượt số đã thu.

## AC-017 · Đổi lịch

- **Truy vết** FR-BOOK-001, WF-017.
- **Given** đã có lịch cũ và sân đích vừa được đặt.
- **When** khách xác nhận đổi lịch.
- **Then** từ chối đổi và giữ lịch cũ, kể cả các dịch vụ bắt buộc đi cùng.

## AC-018 · Check-in

- **Truy vết** FR-BOOK-001, WF-018.
- **Given** booking đã hủy hoặc thuộc chi nhánh ngoài quyền.
- **When** Staff thử check-in.
- **Then** từ chối và không ghi thời điểm check-in.

## AC-019 · Check-out

- **Truy vết** FR-BOOK-001, WF-019.
- **Given** booking chưa check-in.
- **When** Staff thử check-out.
- **Then** từ chối và giữ trạng thái buổi.

## AC-020 · Xử lý no-show

- **Truy vết** FR-BOOK-001, WF-020.
- **Given** đã tới mốc no-show được duyệt, khách chưa check-in.
- **When** Staff xử lý no-show cùng lúc với check-in.
- **Then** chỉ một kết quả chuyển trạng thái được ghi, lịch phù hợp với kết quả đó.

## AC-021 · Lên lịch bảo trì

- **Truy vết** FR-COURT-001, WF-021.
- **Given** sân đã có booking xác nhận.
- **When** người quản lý lên lịch bảo trì thường lệ chồng giờ.
- **Then** từ chối và giữ lịch đặt hiện hành.

## AC-022 · Tạo giải

- **Truy vết** FR-EVENT-001, WF-022.
- **Given** Customer và quản lý có quyền đều nhập cấu hình hợp lệ.
- **When** mỗi người thử công bố giải.
- **Then** chỉ quản lý có quyền công bố được.

## AC-023 · Đăng ký giải

- **Truy vết** FR-EVENT-001, WF-023.
- **Given** giải mở và chỉ còn một suất xác nhận.
- **When** hai đội hợp lệ đồng thời đăng ký.
- **Then** không xác nhận quá số đội. Đăng ký sau hạn bị từ chối.

## AC-024 · Sinh và xếp trận

- **Truy vết** FR-EVENT-001, WF-024.
- **Given** danh sách đội đã chốt và áp dụng loại trực tiếp có BYE.
- **When** quản lý sinh bracket và xếp lịch.
- **Then** đội được BYE đi tiếp theo quy tắc được duyệt và không tạo trận thực tế với BYE. Không ghi lịch chồng sân.

## AC-025 · Ghi kết quả và kết thúc giải

- **Truy vết** FR-EVENT-001, WF-025.
- **Given** trận có hai đội hợp lệ và được phép ghi kết quả.
- **When** người có quyền nhập đội thắng và gửi lại cùng kết quả.
- **Then** đội thắng chỉ đi tiếp một lần hoặc được ghi vô địch nếu là chung kết.

## AC-026 · Cấu hình chi nhánh

- **Truy vết** FR-BRANCH-001, WF-026.
- **Given** cấu hình chi nhánh có giờ kết thúc sớm hơn giờ mở và ca qua đêm chưa được cho phép.
- **When** Admin lưu cấu hình.
- **Then** báo giờ không hợp lệ và giữ cấu hình hiện hành.

## AC-027 · Báo giá sân

- **Truy vết** FR-PRICE-001, WF-027.
- **Given** có hai mức giá hiệu lực nối tiếp rồi bỏ một mức khỏi cấu hình thử.
- **When** hệ thống báo giá cùng khung đi qua hai mức trước và sau thay đổi.
- **Then** lần đầu tính đủ hai phần, lần sau báo thiếu giá thay vì tự điền.

## AC-028 · Tra cứu luật

- **Truy vết** FR-RULE-001, WF-028.
- **Given** đã có nội dung luật chơi sẵn sàng.
- **When** khách mở mục luật.
- **Then** hiển thị đúng bản nội dung đang phục vụ.

## AC-029 · Tra cứu báo cáo

- **Truy vết** FR-REPORT-001, WF-029.
- **Given** kỳ báo cáo có thu thành công, thu lỗi và hoàn thành công.
- **When** Admin tra cứu thực thu.
- **Then** tổng bằng số thu thành công trừ số hoàn thành công trong phạm vi theo chính sách được duyệt.

## AC-030 · Tình huống bổ sung

- **Truy vết** FR-REC-001, WF-006, WF-016.
- **Given** chuỗi có ba buổi độc lập và chính sách cho phép hủy từng buổi.
- **When** khách hủy buổi giữa.
- **Then** chỉ buổi giữa chuyển hủy và giải phóng suất. Hai buổi còn lại giữ lịch và trạng thái.

## AC-031 · Tình huống bổ sung

- **Truy vết** FR-REC-001, WF-006, WF-016.
- **Given** chuỗi còn một buổi đã chơi và hai buổi đủ điều kiện hủy theo cấu hình.
- **When** khách xác nhận hủy cả chuỗi.
- **Then** chỉ các buổi đủ điều kiện được hủy. Phản hồi nêu kết quả từng buổi.

## AC-032 · Tình huống bổ sung

- **Truy vết** FR-PAY-001, WF-014, WF-015.
- **Given** đơn chưa thu có tổng phải thu đã được xác định.
- **When** hệ thống nhận yêu cầu ghi một phần số tiền hoặc tạo đặt cọc.
- **Then** không tạo khoản đặt cọc, kỳ trả góp hoặc đánh dấu đơn đã thanh toán.

## AC-033 · Tình huống bổ sung

- **Truy vết** FR-AUTH-001, WF-001.
- **Given** Customer A có phiên hợp lệ nhưng không sở hữu Booking và Order của Customer B.
- **When** A truy cập trực tiếp từng bản ghi bằng mã định danh.
- **Then** từ chối và không trả dữ liệu của B.

## AC-034 · Tình huống bổ sung

- **Truy vết** FR-BOOK-001, WF-002, WF-003.
- **Given** block 30 phút đã được duyệt và yêu cầu bắt đầu tại phút 15.
- **When** khách gửi yêu cầu đặt.
- **Then** báo sai biên thời gian và không giữ sân.

## AC-035 · Tình huống bổ sung

- **Truy vết** FR-PAY-001, WF-014, WF-016.
- **Given** đơn có lần thu đủ và khách chưa check-in.
- **When** hệ thống nhận thanh toán thành công.
- **Then** trạng thái tiền cập nhật, hệ thống không ghi check-in.

## AC-036 · Tình huống bổ sung

- **Truy vết** FR-EVENT-001, WF-023.
- **Given** giải miễn phí bản đầu đã được duyệt.
- **When** đội hợp lệ được xác nhận.
- **Then** không phát sinh khoản phải thu từ đăng ký.

## AC-037 · Tình huống bổ sung

- **Truy vết** FR-COACH-001, WF-010.
- **Given** lượt HLV đã xác nhận, khách được quyền đổi và HLV bị bận ở giờ mới.
- **When** khách xác nhận đổi lịch.
- **Then** từ chối lịch mới và giữ lịch, giá và trạng thái của lượt hiện hành.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
