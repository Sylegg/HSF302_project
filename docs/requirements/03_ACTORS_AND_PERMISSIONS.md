# Tác nhân và phân quyền

- **Phiên bản** 0.3
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Ghi quyền theo vai trò, sở hữu dữ liệu và phạm vi chi nhánh.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## Tác nhân và quyền chính

| Tác nhân | Quyền hoặc phạm vi |
| --- | --- |
| ADMIN | Toàn hệ thống, chọn chi nhánh khi vận hành. Tạo Staff, gán đúng một chi nhánh, quản lý/khóa/mở Staff và Customer. Cấu hình nghiệp vụ theo phạm vi đã duyệt, quản lý HLV, tạo giải, duyệt hoàn. |
| STAFF | Chỉ chi nhánh được phân công. Walk-in, check-in/out, no-show, đổi sân phù hợp, xác nhận và giao/trả dịch vụ, ghi thu tại sân, vận hành giải. Quản lý khả dụng HLV khi được cấp quyền. |
| CUSTOMER | Đăng ký/đăng nhập bằng số điện thoại và mật khẩu, OTP email cho xác minh và khôi phục. Xem giao dịch của mình, đặt sân/HLV, hủy/đổi, đổi điểm và đăng ký đội theo điều kiện. |
| Guest | Khách chưa xác thực, truy cập nội dung công khai và có thể đăng ký/khôi phục. |
| Walk-in | Khách không cần tài khoản. Staff/Admin ghi tên và số điện thoại. Không tích điểm nếu không có tài khoản. |
| HLV | Đối tượng được quản lý tại một chi nhánh. Không có quyền đăng nhập chuyên biệt trong bản đầu. |

Email OTP không xác minh quyền sở hữu số điện thoại. Quyền chọn chi nhánh của Admin và giới hạn chi nhánh của Staff phải được kiểm phía máy chủ. Chi tiết bảo mật/khóa tài khoản còn mở ở OQ-001.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
