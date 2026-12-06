# Phạm vi dự án

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Xác lập ranh giới nghiệp vụ và các thay đổi so với v1.0.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## Trong phạm vi

- Theo phản hồi giảng viên, đặt sân theo loại và hệ thống phân sân, đặt định kỳ độc lập, Order chung, thưởng điểm và voucher, đặt HLV theo giờ, quản lý giải do bên vận hành tổ chức và cung cấp luật chơi.
- Ứng viên từ v1.0 gồm tài khoản, quản lý chi nhánh/sân/giá, 30 phút mỗi block, nhiều sân trong một buổi, walk-in, check-in/out, no-show, bảo trì, thu online/tại sân, hoàn tiền theo chính sách và giải loại trực tiếp miễn phí.
- Dịch vụ thuê vợt, bán nước và ghi nhận giao/trả ở mức phục vụ khách. Cơ chế khả dụng đơn giản chờ OQ-008.

## Tùy chọn cần xác nhận

Mua dịch vụ độc lập, quản trị nội dung luật, tài khoản HLV, HLV nhiều chi nhánh, giới hạn số lượng dịch vụ, báo cáo và các phương thức tích hợp online phụ thuộc câu hỏi mở.

## Ngoài phạm vi và đã thay thế

| Hạng mục | Trạng thái | Căn cứ |
| --- | --- | --- |
| BranchInventory, trừ tồn, lịch sử biến động kho, quản lý từng cây vợt | OUT_OF_SCOPE | LF-01 |
| MembershipPackage, Subscription, SubscriptionSchedule, bảng giá cố định và bậc giảm giá hội viên | SUPERSEDED | LF-02, LF-06 |
| Khách phải chọn mã sân vật lý | SUPERSEDED | LF-04 |
| Chứng từ làm nguồn duy nhất và độc lập theo booking/gói/đăng ký | SUPERSEDED | LF-05, quyết định Invoice còn mở |
| Customer tự tổ chức giải | OUT_OF_SCOPE | LF-07 |
| Đặt cọc, trả góp, thu một phần | OUT_OF_SCOPE | Ràng buộc Mission 01 |
| Vòng bảng, giải thưởng, thu phí giải, điểm từng ván | PROPOSED | Loại khỏi bản đầu theo v1.0, chờ OQ-013 |
| Mô hình 22 bảng, mô hình dữ liệu cuối cùng, SQL, Java, sơ đồ Use Case và Activity hoàn chỉnh | OUT_OF_SCOPE | Phạm vi Mission 01 |

Thiết kế cũ được giữ nguyên để tra cứu lịch sử. Những phần bị thay thế chỉ dùng để giải thích nguồn gốc thay đổi.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
