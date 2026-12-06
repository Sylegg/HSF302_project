# Tổng quan dự án

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Thống nhất bối cảnh và mục tiêu trước khi mô hình hóa.

## Tài liệu liên quan

[Danh mục tài liệu](../README.md) · [Phản hồi giảng viên](../reviews/LECTURER_FEEDBACK.md)

## Bối cảnh

Pickleball Court Management System là dự án phần mềm đại học về vận hành trung tâm pickleball nhiều chi nhánh. Ứng dụng web ưu tiên desktop. Stack định hướng gồm Java, Spring Boot/Spring MVC, Spring Security, Spring Data JPA/Hibernate, Thymeleaf, HTML/CSS/JavaScript, Microsoft SQL Server và Git/GitHub. Phiên bản và phụ thuộc thực tế chờ kiểm tra khi có mã nguồn.

Customer tìm và đặt sân theo loại, xem giao dịch của mình và đăng ký giải. Staff hỗ trợ điều phối và thu tiền tại cơ sở theo quyền. Chủ cơ sở hoặc quản lý được ủy quyền tổ chức giải. Admin vận hành cấu hình hệ thống. Khách vãng lai được phục vụ qua Staff theo ứng viên baseline.

## Kết quả nghiệp vụ

- Thống nhất lịch sân cho đặt lẻ, đặt định kỳ, giải đấu và bảo trì.
- Dùng một mã Order để nhận diện booking và các khoản mua trong cùng giao dịch.
- Quản lý thông tin dịch vụ, lượt thuê HLV, biến động điểm và voucher.
- Duy trì dấu vết vận hành và tài chính để truy xuất khi thay đổi lịch hoặc hoàn tiền.

Tài liệu ghi nhận dữ liệu nghiệp vụ cần lưu trong từng yêu cầu và từng luồng. Định danh, mô hình quan hệ, cách lưu và công nghệ triển khai thuộc các pha sau.

## Nguồn và trạng thái

Ưu tiên phản hồi giảng viên xác nhận, quyết định nhóm xác nhận, yêu cầu đã duyệt, thiết kế nháp, UI và đề xuất. `CONFIRMED` ghi nhận nội dung đã nêu rõ trong phản hồi giảng viên do người dùng cung cấp. `PROPOSED` là ứng viên cần duyệt. `NEEDS_CLARIFICATION` ghi phần chưa chốt. `SUPERSEDED` ghi quyết định cũ đã bị thay thế, `OUT_OF_SCOPE` ghi ranh giới phạm vi và `REJECTED` dành cho đề xuất bị bác có bằng chứng. MUST, SHOULD và COULD thể hiện mức ưu tiên độc lập.

Nguồn cũ là bản Word `01_System_Requirements_And_Design_v1.0.docx`, trạng thái nháp và lưu riêng trong workspace. Quy định cũ được tham chiếu theo ID BR01–BR27 hoặc RV12–RV20 khi liên quan.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
