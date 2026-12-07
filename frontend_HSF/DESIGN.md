---
name: CourtLine Pickleball Management
description: Hệ thống đặt sân và vận hành cụm sân Pickleball đa chi nhánh theo ngôn ngữ thị giác mặt sân thi đấu chuyên nghiệp.
colors:
  court-emerald: "#0B6E4F"
  court-emerald-hover: "#095A41"
  court-emerald-soft: "#E6F4EE"
  deep-court: "#073B2A"
  optic-pickleball-lime: "#C6F432"
  cool-court-canvas: "#F6F8F7"
  pure-card-surface: "#FFFFFF"
  muted-slate-surface: "#EFF3F1"
  hairline-sage-border: "#E3E8E6"
  strong-sage-border: "#C8D3CE"
  primary-forest-ink: "#0F1F1A"
  secondary-slate-ink: "#5B6B65"
  status-success: "#15803D"
  status-warning: "#B45309"
  status-danger: "#B91C1C"
  status-info: "#1D4ED8"
typography:
  display:
    fontFamily: "'Be Vietnam Pro', Inter, system-ui, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 700
    lineHeight: 1.16
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "'Be Vietnam Pro', Inter, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Be Vietnam Pro', Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "'Be Vietnam Pro', Inter, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'Be Vietnam Pro', Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "10px"
  card: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "64px"
components:
  button-primary:
    backgroundColor: "{colors.court-emerald}"
    textColor: "{colors.pure-card-surface}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.court-emerald-hover}"
  button-secondary:
    backgroundColor: "{colors.pure-card-surface}"
    textColor: "{colors.primary-forest-ink}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-danger:
    backgroundColor: "{colors.status-danger}"
    textColor: "{colors.pure-card-surface}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  card-surface:
    backgroundColor: "{colors.pure-card-surface}"
    textColor: "{colors.primary-forest-ink}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: CourtLine Pickleball Management

## Overview

**Creative North Star: "Architectural Court Precision"**

CourtLine mang ngôn ngữ thị giác của một tổ hợp sân thi đấu Pickleball chuẩn USAPA vào giao diện phần mềm vận hành: mặt sân xanh đậm kẻ vạch trắng sắc gọn, nền sáng pha sắc xanh lạnh điềm tĩnh giúp nhân viên lễ tân làm việc liên tục nhiều giờ không mỏi mắt, và từng con số tài chính hay khung 30 phút đều thẳng cột tuyệt đối.

Hệ thống từ chối hoàn toàn các đặc điểm trang trí rập khuôn của giao diện AI-generated: không sử dụng chữ chuyển sắc (gradient text), không phủ lớp kính mờ (glassmorphism) vô nghĩa, không dùng nhãn chữ in hoa cách chữ (tracked-out uppercase eyebrow) phía trên tiêu đề, không kẻ vạch màu lệch một cạnh thẻ và không dùng emoji thay cho icon kỹ thuật.

**Key Characteristics:**
- Bề mặt sáng pha sắc xanh sân (`#F6F8F7`) kết hợp thẻ trắng (`#FFFFFF`) viền mảnh `1px` (`#E3E8E6`) tạo phân cấp rõ ràng mà không cần đổ bóng dày.
- Điểm nhấn vàng chanh bóng pickleball (`#C6F432`) chỉ xuất hiện tiết chế trên nền xanh đậm (`#073B2A`) hoặc đen mực (`#0F1F1A`) để bảo đảm độ tương phản đạt trên `13.5:1`.
- Bộ chữ `"Be Vietnam Pro"` tối ưu dấu tiếng Việt kết hợp `font-variant-numeric: tabular-nums` bắt buộc cho mọi đơn giá VND, khung giờ 24h, mã sân và đồng hồ đếm ngược 15 phút.
- Phân tách hai chế độ điều hướng theo ngữ cảnh: thanh ngang thoáng đãng cho Khách đặt sân (`Guest` / `Customer`) và thanh bên thu gọn `260px` cho Nhân viên lễ tân & Quản trị viên (`Staff` / `Admin`).

## Colors

Bảng màu kết hợp sắc xanh mặt sân Acrylic chuyên nghiệp với hệ màu trung tính lạnh có pha sắc xanh lá nhẹ, bảo đảm độ tương phản chữ/nền đạt chuẩn WCAG AA (`>= 4.5:1`).

### Primary
- **Court Emerald** (`#0B6E4F`): Màu hành động chính trên toàn hệ thống (nút CTA chính, trạng thái đang chọn, đường biểu đồ thực thu, liên kết điều hướng). Đạt độ tương phản `6.27:1` với chữ trắng.
- **Court Emerald Hover** (`#095A41`): Trạng thái di chuột và nhấn giữ của nút chính.
- **Court Emerald Soft** (`#E6F4EE`): Nền dịu cho các ô khung giờ đã đặt, tab đang mở và thẻ tóm tắt mã sân được phân bổ.
- **Deep Court** (`#073B2A`): Bề mặt tối đặc trưng cho sơ đồ kỹ thuật sân SVG, khung tra cứu nhanh ở trang chủ, thẻ số dư điểm thưởng và tiêu đề thẻ chi nhánh.

### Secondary
- **Optic Pickleball Lime** (`#C6F432`): Sắc vàng chanh của quả bóng thi đấu 40 lỗ; chỉ dùng làm huy hiệu số sân, tâm điểm sơ đồ sân và trạng thái đang chọn trên nền tối.

### Neutral
- **Cool Court Canvas** (`#F6F8F7`): Nền tổng thể của mọi trang, giúp các thẻ trắng nổi bật tự nhiên.
- **Pure Card Surface** (`#FFFFFF`): Bề mặt thẻ dữ liệu, bảng, ngăn kéo phải (drawer) và hộp thoại (modal).
- **Muted Slate Surface** (`#EFF3F1`): Nền tiêu đề bảng dính (sticky table header), nhóm nút lọc khung giờ và ô nhập bị vô hiệu hóa.
- **Hairline Sage Border** (`#E3E8E6`) & **Strong Sage Border** (`#C8D3CE`): Hệ viền `1px` phân tách vùng thông tin và phản hồi khi di chuột.
- **Primary Forest Ink** (`#0F1F1A`) & **Secondary Slate Ink** (`#5B6B65`): Cặp màu chữ chính (`16.4:1`) và chữ mô tả phụ (`5.37:1`), không dùng màu xám thuần thiếu sức sống.

### Named Rules
**The Dark-Ground Lime Rule.** Màu vàng chanh (`#C6F432`) chỉ được phép đặt trên bề mặt tối (`#073B2A` hoặc `#0F1F1A`) hoặc mang chữ màu mực tối (`#0F1F1A`); tuyệt đối không dùng làm màu chữ hay viền trên nền sáng vì vi phạm độ tương phản.

**The Semantic Pairing Rule.** Mọi trạng thái vận hành (`#15803D` thành công, `#B45309` đang giữ/cảnh báo, `#B91C1C` hủy/lỗi, `#1D4ED8` đang chơi/thông tin) luôn đi kèm nền nhạt đồng bộ, viền mảnh bao quanh toàn khối và icon SVG ngữ nghĩa — không bao giờ chỉ dùng màu đơn độc.

## Typography

**Display Font:** Be Vietnam Pro (fallback Inter, system-ui, sans-serif)
**Body Font:** Be Vietnam Pro (fallback Inter, system-ui, sans-serif)

**Character:** Hiện đại, hình học gọn gàng với dấu thanh tiếng Việt cân đối, mang lại cảm giác tin cậy của một sản phẩm thương mại được thiết kế riêng cho thị trường Việt Nam.

### Hierarchy
- **Display** (`700`, `26px–42px`, line-height `1.16`, tracking `-0.015em`): Tiêu đề chính trên trang chủ và thẻ số dư điểm thưởng lớn.
- **Headline** (`600`, `24px–28px`, line-height `1.25`, tracking `-0.015em`): Tiêu đề đầu mỗi màn hình vận hành, đặt sân và báo cáo.
- **Title** (`600`, `16px–18px`, line-height `1.35`): Tiêu đề thẻ chi nhánh, ngăn kéo chi tiết (drawer) và hộp thoại xác nhận.
- **Body** (`400–500`, `14px–16px`, line-height `1.6`): Nội dung biểu mẫu, bảng dữ liệu; riêng trang Luật chơi (`/rules`) giữ khổ chữ `16px` với độ rộng dòng tối đa `70ch` dễ đọc.
- **Label** (`600`, `11px–12px`, line-height `1.4`): Nhãn cột bảng, huy hiệu trạng thái và chú thích đơn vị tính.

### Named Rules
**The Tabular Ledger Rule.** Mọi số tiền VND (`1.250.000 đ`), khung giờ (`16:30 – 18:00`), bộ đếm ngược (`14:59`), mã OTP và chỉ số KPI bắt buộc bật `font-variant-numeric: tabular-nums` để các hàng số thẳng cột tuyệt đối khi so sánh.

**The Self-Standing Heading Rule.** Tiêu đề tự mang trọng lượng phân cấp của nó; không chèn dòng chữ in hoa nhỏ (kicker/eyebrow) trang trí phía trên tiêu đề.

## Layout

Hệ thống vận hành trên nhịp lưới `8px` (`4px` cho tinh chỉnh vi mô trong bảng và huy hiệu):
- **Khung Công khai & Khách hàng (`Guest` / `Customer`):** Thanh điều hướng ngang cố định cao `68px` (`scroll-padding-top: 88px`), khung nội dung rộng tối đa `1320px–1360px` căn giữa với lề hai bên cân xứng (`16px` trên mobile, `24px` trên tablet/desktop). Các luồng đặt sân (`/availability`, `/bookings/new`, `/orders/:id/payment`) dùng lưới 12 cột bất đối xứng `8:4` hoặc `6:6` với cột phải dính (`sticky top-[88px]`) hiển thị phiếu báo giá bóc tách từng block 30 phút.
- **Khung Vận hành & Quản trị (`Staff` / `Admin`):** Thanh bên trái cố định rộng `260px` (thu gọn còn `72px`, chuyển thành ngăn kéo trượt trên màn hình `< 1024px`), đi kèm hộp ngữ cảnh chi nhánh ngay đầu sidebar (dropdown chọn phạm vi cho `Admin`, huy hiệu khóa cố định cho `Staff`).
- **Responsive thích ứng (`1440px`, `1280px`, `768px`, `390px`):** Trên mobile `390px`, khung tra cứu nhanh trên trang chủ vẫn giữ trọn nút hành động chính ngay trong khung nhìn đầu tiên; lưới lịch sân 30 phút và sơ đồ giải đấu loại trực tiếp hỗ trợ cuộn ngang mượt với cột mã sân ghim dính bên trái.

## Elevation & Depth

Hệ thống ưu tiên phân lớp bằng sắc độ nền (`#F6F8F7` so với `#FFFFFF` và `#EFF3F1`) cùng viền mảnh `1px` hơn là bóng đổ dày. Bóng đổ chỉ đóng vai trò tách lớp vật lý nhẹ nhàng cho bề mặt thẻ, menu nổi và hộp thoại.

### Shadow Vocabulary
- **Card Rest** (`box-shadow: 0 1px 2px rgba(15, 31, 26, 0.06)`): Độ nổi rất nhẹ kết hợp viền `1px` cho mọi thẻ dữ liệu và nút chính.
- **Floating Popover** (`box-shadow: 0 8px 24px -4px rgba(15, 31, 26, 0.10), 0 2px 6px -1px rgba(15, 31, 26, 0.05)`): Dùng cho menu thao tác `"..."`, hộp thông báo vận hành và thông báo toast góc trên phải.
- **Modal & Drawer Overlay** (`box-shadow: 0 20px 44px -8px rgba(15, 31, 26, 0.18), 0 4px 12px -2px rgba(15, 31, 26, 0.08)`): Tách biệt hoàn toàn hộp thoại xác nhận và ngăn kéo bên phải trên lớp phủ mờ `rgba(15, 31, 26, 0.45)`.

## Shapes

- **Thẻ & Khung chứa lớn (`16px`):** Bo góc vừa phải, hiện đại nhưng giữ sự nghiêm túc của công cụ vận hành thương mại; không lồng thẻ bo góc lớn chồng chéo nhiều tầng.
- **Nút bấm, Ô nhập liệu & Khối thông báo (`10px`):** Đồng nhất chiều cao chuẩn `40px` (`36px` cho cỡ nhỏ `sm`, `44px` cho cỡ lớn `lg`) giúp các hàng bộ lọc ngang luôn thẳng mép.
- **Huy hiệu trạng thái & Điểm thưởng (`9999px` pill):** Viền mảnh `1px` bao trọn vòng ngoài, tuyệt đối không dùng vạch màu dày lệch một bên (`border-left`).

## Components

### Buttons
- **Shape:** Bo góc điều khiển (`10px`), chữ `500–600`, luôn giữ trên một dòng (`whitespace-nowrap`) cho các nút hành động ngắn trong bảng và thẻ.
- **Primary:** Nền `#0B6E4F`, chữ trắng `#FFFFFF`, hover `#095A41`, nhấn xuống dịch chuyển nhẹ `0.5px`; trạng thái `loading` hiển thị vòng xoay SVG đồng trục không làm nhảy kích thước nút.
- **Secondary & Ghost:** Secondary nền trắng `#FFFFFF` viền `#E3E8E6`, hover nền `#EFF3F1`; Ghost nền trong suốt dùng cho hành động phụ.
- **Danger:** Nền `#B91C1C` chữ trắng, chỉ xuất hiện cho các hành động hủy sân, khóa tài khoản, từ chối hoàn tiền hoặc đánh dấu No-show và luôn mở hộp thoại xác nhận nêu rõ hệ quả.

### Status Badges (Chips)
- **Style:** Viên nang (`9999px`), cao gọn với padding `2px 10px`, cỡ chữ `12px`, luôn kết hợp icon SVG `14px` bên trái cùng nhãn tiếng Việt rõ nghĩa.
- **State:** `Đang giữ sân` (vàng hổ phách), `Đã xác nhận / Đã thu đủ` (xanh lá), `Đang trên sân` (xanh dương), `Đã hoàn thành` (xám đá), `Đã hủy / Không khớp` (đỏ), `No-show / Bảo trì` (cam đậm).

### Cards / Containers
- **Corner Style:** `16px`, viền `1px solid #E3E8E6`, nền `#FFFFFF`, bóng `Card Rest`.
- **Internal Padding:** `20px–24px` cho thẻ nội dung chính, `16px` cho dải thẻ chỉ số tài chính (Financial Ledger Strip).

### Inputs / Fields & 6-Digit OTP
- **Style:** Cao `40px`, bo góc `10px`, nền `#FFFFFF`, viền `#E3E8E6`, nhãn `<label>` nằm phía trên rõ ràng.
- **Focus & Error:** Khi focus bằng bàn phím hiện vòng `:focus-visible` `2px solid #0B6E4F` cách `2px`; khi lỗi chuyển viền `#B91C1C` kèm dòng thông báo `role="alert"` và icon ngay dưới chân ô.
- **OTP 6 số:** 6 ô rời `48px × 56px` chữ số `tabular-nums`, hỗ trợ tự nhảy ô khi gõ, lùi ô bằng `Backspace` và dán chuỗi 6 số một lần.

### Navigation
- **Khách hàng:** Thanh ngang trên cùng nền trắng cố định, mục đang mở tô nền `#E6F4EE` chữ `#0B6E4F` đậm, góc phải nổi bật viên nang điểm thưởng nền `#073B2A` chấm vàng `#C6F432`.
- **Nhân viên & Quản trị:** Sidebar trái phân nhóm theo nghiệp vụ, mục đang chọn nền `#0B6E4F` chữ trắng; đi kèm thanh tiêu đề trên có Breadcrumb, ô tìm kiếm nhanh mã `BK / ORD` và chuông cảnh báo vận hành.

### Signature Components
- **30-Minute Court Schedule Matrix:** Lưới lịch sân có cột mã sân ghim dính bên trái, bộ lọc nhanh 4 dải giờ (`Cả ngày`, `Sáng`, `Chiều`, `Chiều tối`), mã hóa đồng thời bằng màu nền, viền và nhãn chữ ngắn (`+`, `Giữ`, `Đặt`, `Chơi`, `Giải`, `B.Trì`) cho phép lễ tân thao tác tức thì.
- **Interactive Pickleball Court Diagram & Single-Elimination Bracket:** Sơ đồ kỹ thuật mặt sân `13,41m × 6,10m` có vùng Kitchen `2,13m` bấm tương tác và cây thi đấu loại trực tiếp 8 nhánh có đường nối SVG kèm nhánh `BYE`.

## Do's and Don'ts

### Do:
- **Do** tách bạch và hiển thị song hành 4 con số tài chính (`Tổng phải thu`, `Đã thu`, `Còn phải thu`, `Đã hoàn`) bằng `tabular-nums` ở mọi màn hình Order, Thanh toán, Ghi thu, Hoàn tiền và Báo cáo.
- **Do** sử dụng ngăn kéo trượt bên phải (Right Drawer) cho các tác vụ thêm/sửa cấu hình và kiểm tra đối soát để người vận hành không mất ngữ cảnh bảng dữ liệu.
- **Do** yêu cầu xác nhận qua `ConfirmModal` có nêu rõ hệ quả trước mọi thao tác rủi ro (hủy Booking, hủy chuỗi lịch cố định, khóa tài khoản, duyệt hoàn tiền).
- **Do** giữ mọi chuyển động trong ngưỡng `150ms–200ms` chỉ trên các thuộc tính cụ thể (`transition-colors`, `transition-transform`) và tắt chuyển động khi bật `prefers-reduced-motion: reduce`.

### Don't:
- **Don't** dùng emoji làm icon điều hướng, trạng thái hay minh họa ở bất kỳ đâu; chỉ dùng hệ icon vector nét mảnh thống nhất (`lucide-react`) và hình vẽ SVG kỹ thuật.
- **Don't** đặt màu vàng chanh `#C6F432` làm chữ hoặc viền trên nền trắng `#FFFFFF` hay `#F6F8F7`.
- **Don't** dùng `transition: all`, chữ gradient, hiệu ứng kính mờ trang trí, viền màu lệch một cạnh (`border-l-4`) hoặc dòng nhãn chữ in hoa cách chữ phía trên tiêu đề.
- **Don't** bắt khách hàng tự chọn mã sân vật lý lẻ khi đặt online — khách chọn Loại sân & Khung 30 phút, hệ thống tự phân mã sân tối ưu sau khi xác nhận.
