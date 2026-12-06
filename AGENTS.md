# Hướng dẫn tác nhân dự án

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Định hướng thực hiện và kiểm tra các nhiệm vụ được nhóm giao.

## Tài liệu liên quan

[Mục lục tài liệu](docs/README.md) · [Báo cáo Mission 01](docs/reviews/PHASE_01_REVIEW.md)

## Dự án và nguồn có thẩm quyền

Pickleball Court Management System là ứng dụng web đại học. Stack định hướng gồm Java, Spring MVC, Spring Security, Spring Data JPA/Hibernate, Thymeleaf và Microsoft SQL Server. Kiểm tra phụ thuộc thực tế trước khi triển khai.

Thứ tự ưu tiên là phản hồi giảng viên đã xác nhận, quyết định nhóm đã xác nhận, yêu cầu đã duyệt, thiết kế đã duyệt, triển khai hiện có, UI và đề xuất. Khi nguồn có thẩm quyền mâu thuẫn, ghi nhận xung đột và xin quyết định. Tài liệu mới ở trạng thái DRAFT. Chỉ người có thẩm quyền mới phê duyệt nghiệp vụ và thiết kế.

## Pha thực hiện

1. Business Requirements và Business Rules.
2. Use Case Modeling.
3. Activity Diagram Modeling.
4. Sequence Diagram Modeling.
5. Conceptual Data Model.
6. Logical Data Model.
7. Physical Data Model.
8. Database Implementation.
9. Application Implementation.
10. Integration and Testing.

Giữ phạm vi pha được giao. Mission 01 chỉ sửa tài liệu yêu cầu, hồ sơ review và hướng dẫn tác nhân cấp repo. Giữ tài liệu thiết kế cũ và ghi rõ quyết định đã bị thay thế. Chờ nhóm duyệt yêu cầu trước pha mô hình hóa tiếp theo.

## Yêu cầu và triển khai

- Duy trì ID ổn định, liên kết nguồn/FR/BR/WF/AC và mã OQ cho quyết định còn mở. Ghi dữ liệu nghiệp vụ cần lưu và phân biệt đề xuất với nội dung xác nhận.
- Khi được phép thiết kế dữ liệu, khai báo rõ định danh, quan hệ, toàn vẹn, giá lịch sử, lịch giao nhau, trạng thái tiền, giao dịch và xử lý đồng thời. Mỗi bảng cần có yêu cầu truy vết được.
- Khi được phép triển khai, kiểm tra cấu trúc hiện hành, phân tầng Controller/Service/Repository, xác thực đầu vào và quyền ở máy chủ, bảo vệ bí mật, giữ nhất quán giao dịch và kiểm thử hành vi thay đổi.
- Phân vai phân tích, kiến trúc, phát triển, review và kiểm thử theo nhiệm vụ. Mỗi worktree chỉ có một tác nhân sửa tại một thời điểm. Reviewer mặc định đọc. Tester báo bằng chứng tái hiện.

## Git và review

- Kiểm tra nhánh hiện tại, `git status`, thay đổi người dùng và hướng dẫn trong `AGENTS.md` trước mỗi nhiệm vụ.
- Làm tài liệu và thiết kế trên `docs/system-design`. Giữ thay đổi nháp khỏi `main` và `develop`. Bảo toàn công việc hiện có, tránh thao tác Git phá hủy.
- Chạy `git diff --check`, rà cả file mới, ghi danh sách thay đổi, câu hỏi chưa chốt và commit message đề xuất. Công bố bằng chứng thực tế và nêu phần chưa xác minh.
- Commit, push, merge và deploy cần ủy quyền rõ ràng. Mọi thay đổi thiết kế phải qua Pull Request và review nhóm trước khi tích hợp. Chỉ sang mission tiếp theo khi được giao.
- Báo trạng thái PASS, PARTIAL, BLOCKED hoặc FAILED theo nhiệm vụ. PASS thể hiện đạt kiểm tra kỹ thuật và tài liệu. Phê duyệt của nhóm được ghi riêng.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
