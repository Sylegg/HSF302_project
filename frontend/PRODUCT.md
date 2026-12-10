# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript + Tailwind CSS (selected by user; structured with modular components, CSS custom property design tokens, and realistic centralized mock state so templates and interactions map cleanly to production backends/Thymeleaf or REST APIs).

## Users

1. **Guest (Khách vãng lai):** Người chơi pickleball muốn tra cứu nhanh sân trống theo khung giờ 30 phút, xem báo giá minh bạch theo khung giờ thường/cao điểm, đọc luật chơi, xem giải đấu và đăng ký tài khoản xác thực OTP.
2. **Customer (Khách hàng có tài khoản):** Người chơi đặt sân lẻ (giữ chỗ 15 phút thanh toán online hoặc trả tại sân), đặt lịch cố định hàng tuần (xử lý xung đột từng buổi), thuê HLV/dịch vụ (vợt, nước), theo dõi Order, tích & đổi điểm thưởng lấy voucher, và đăng ký đội giải đấu đôi.
3. **Staff (Nhân viên vận hành chi nhánh):** Nhân viên lễ tân/vận hành được phân công cố định tại đúng 1 chi nhánh; theo dõi lưới lịch sân 30 phút trong ngày, tạo booking walk-in, lập lịch bảo trì, check-in/check-out/no-show, ghi nhận dịch vụ tại sân (giao/trả vợt từng phần), thu tiền tại sân và vận hành giải đấu chi nhánh.
4. **Admin (Quản trị hệ thống):** Quản lý chuỗi trung tâm nhiều chi nhánh (Quận 1, Thủ Đức, Bình Thạnh); cấu hình chi nhánh, giờ mở cửa, loại sân, ma trận giá theo khung giờ, danh mục dịch vụ, HLV, ưu đãi voucher, tài khoản Staff/Customer, đối soát giao dịch thanh toán, duyệt hoàn tiền và xem báo cáo doanh thu thực thu.

## Product Purpose

**CourtLine (Hệ thống Quản lý Cụm sân Pickleball đa chi nhánh)** số hóa trọn vẹn chuỗi vận hành từ đặt sân theo loại sân (hệ thống tự động phân mã sân tối ưu sau khi xác nhận), định giá động theo block 30 phút vắt qua nhiều khung giá, đặt lịch lặp tuần có kiểm soát xung đột, tách bạch Order dịch vụ & thu/hoàn tiền minh bạch, đến tổ chức giải đôi loại trực tiếp.

## Positioning

Khác với các công cụ đặt lịch chung chung bắt khách tự dò từng mã sân rời rạc, hệ thống cho phép khách đặt theo **Loại sân & Khung 30 phút** với báo giá bóc tách từng block ngay tức thì và tự động phân bổ mã sân tối ưu; đồng thời tách rõ **Trạng thái Booking** khỏi **Dòng tiền Thực thu / Hoàn tiền (Order & Reconciliation)** cho vận hành chuỗi nhiều chi nhánh.

## Operating Context

- Hoạt động thực tế tại 3 chi nhánh TP.HCM (Quận 1, Thủ Đức, Bình Thạnh), khung giờ mở cửa 06:00–22:00.
- Nhân viên lễ tân thao tác liên tục trên màn hình Desktop (1280–1440px) tại quầy trong giờ cao điểm chiều tối (17:00–22:00), cần mật độ thông tin rõ, số liệu tiền tệ đồng nhất (`1.250.000 đ`), phân biệt tức thì đã thu / còn phải thu / đã hoàn.
- Khách hàng tra cứu và đặt sân trên cả Desktop, Tablet (768px) và Mobile (390px), có đồng hồ đếm ngược 15 phút giữ sân khi thanh toán online.

## Capabilities and Constraints

- Chỉ triển khai Frontend Demo UX/UI chất lượng thương mại với kho dữ liệu mẫu tập trung, nhất quán xuyên suốt mọi trang (Booking, Order, Thanh toán, Đối soát, Hoàn tiền, Điểm thưởng, Báo cáo đều khớp mã và số tiền).
- Mọi nút, form, bộ lọc, modal xác nhận, drawer, chuyển vai trò (Role Switcher: Guest / Customer / Staff / Admin) và chuyển chi nhánh hoạt động tương tác thực sự.
- Ngôn ngữ: Tiếng Việt chuẩn xác, tự nhiên; tên vai trò (`Guest`, `Customer`, `Staff`, `Admin`) và mã trạng thái kỹ thuật giữ nhất quán theo tài liệu đặc tả.
- Định dạng Việt Nam: Tiền tệ VND `1.250.000 đ`, giờ 24h (`HH:mm`), ngày `dd/MM/yyyy`.
- Đầy đủ các trạng thái trên các luồng: Loading (skeleton), Empty state có hướng dẫn hành động, Lỗi validate dưới từng trường, và mô phỏng kiểm tra trạng thái 403 (sai quyền/sai chi nhánh), 404 (không tìm thấy), 409 (xung đột lịch sân/trạng thái kèm nút tải lại hoặc phương án xử lý).

## Brand Commitments

Các ràng buộc thị giác được chốt cố định từ đặc tả gốc:
- **Primary:** Xanh lá mặt sân `#0B6E4F` (hover `#095A41`, nền nhạt `#E6F4EE`).
- **Accent:** Vàng chanh bóng pickleball `#C6F432` (chỉ dùng làm điểm nhấn nhỏ: badge trên nền tối, vạch nhấn, highlight phụ; không lạm dụng).
- **Neutral:** Nền trang `#F6F8F7`, bề mặt thẻ `#FFFFFF`, viền `#E3E8E6`, chữ chính `#0F1F1A`, chữ phụ `#5B6B65`.
- **Trạng thái:** Thành công `#15803D`, Cảnh báo `#B45309`, Lỗi `#B91C1C`, Thông tin `#1D4ED8` (kèm nền nhạt tương ứng).
- **Typography:** Font `"Be Vietnam Pro"` (fallback `Inter, system-ui`), chữ số `tabular-nums` cho tiền tệ, thời gian và số liệu.
- **Hình học & Chuyển động:** Lưới 8px; bo góc thẻ `16px`, nút và ô nhập `10px`, badge `pill`; bóng đổ rất nhẹ (`0 1px 2px rgba(15,31,26,.06)`); chuyển động tinh tế `150–200ms`, tôn trọng `prefers-reduced-motion`, không dùng emoji làm icon.

## Evidence on Hand

- Đặc tả đầy đủ tại `Prompt thiết kế giao diện – Pickleball Court Management.md` (Prompt 0 + 5 phân hệ TV1–TV5).
- Dữ liệu vận hành chuẩn hóa: 3 chi nhánh (Quận 1, Thủ Đức, Bình Thạnh), 2 loại sân (Sân tiêu chuẩn, Sân VIP có mái che), 15 sân (Q1-01..05, TD-01..06, BT-01..04), 12+ Booking đa trạng thái, 1 chuỗi đặt lặp hàng tuần, 8+ Order, dịch vụ thuê vợt/bán nước, 4 HLV, 1 giải đôi 8 đội có BYE, danh mục voucher và sổ cái điểm thưởng. Không dùng "Lorem ipsum", không bịa trích dẫn đánh giá khách hàng ảo.

## Product Principles

1. **Minh bạch tài chính tuyệt đối:** Luôn tách rõ và hiển thị song hành Tổng đơn, Đã thu, Còn phải thu và Đã hoàn; thực thu tách bạch khỏi số lượng Booking xác nhận.
2. **Giảm tải quyết định cho người đặt, tối ưu vận hành cho sân:** Khách chỉ chọn loại sân và khung giờ 30 phút với giá tính sẵn từng block; hệ thống tự phân mã sân và kiểm soát xung đột tức thì.
3. **An toàn thao tác theo vai trò và chi nhánh:** Mọi hành động rủi ro (hủy sân, hủy chuỗi, khóa tài khoản, duyệt hoàn tiền, sửa tỉ số) đều nêu rõ hệ quả trước khi xác nhận; quyền hạn Staff khóa chặt trong chi nhánh được phân công.
4. **Thị giác điềm tĩnh, chuẩn xác:** Ưu tiên cấu trúc thông tin, độ tương phản và tốc độ quét mắt tại quầy lễ tân hơn mọi hiệu ứng trang trí dư thừa.

## Accessibility & Inclusion

- Độ tương phản chữ/nền đạt tối thiểu WCAG AA (`4.5:1` cho chữ thường, `3:1` cho chữ lớn và ranh giới điều khiển).
- Điều hướng bàn phím đầy đủ với thứ tự `Tab` hợp lý, `skip link`, `focus-visible` rõ nét, không bị thanh cố định che khuất.
- Không bao giờ chỉ dùng màu sắc để truyền đạt trạng thái (luôn đi kèm nhãn chữ và icon SVG ngữ nghĩa).
- Tôn trọng `prefers-reduced-motion: reduce`.
