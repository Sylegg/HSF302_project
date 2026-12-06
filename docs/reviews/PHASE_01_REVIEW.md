# Báo cáo rà soát Mission 01

- **Phiên bản** 0.1
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Báo cáo kết quả, bằng chứng kiểm tra và quyết định cần nhóm xem xét.

## Tài liệu liên quan

[Danh mục](../README.md) · [Ma trận truy vết](../requirements/10_REQUIREMENTS_TRACEABILITY.md) · [Câu hỏi mở](../requirements/08_OPEN_QUESTIONS.md)

## Kết luận · PARTIAL

Đã soạn bộ baseline nghiệp vụ. Nhóm cần xác nhận các chính sách còn mở và review qua Pull Request. Pha tiếp theo sau khi được duyệt là Mission 02 — Use Case Modeling.

## Khảo sát và nguồn

- Workspace ban đầu chưa có Git và chỉ có bản Word `01_System_Requirements_And_Design_v1.0.docx`. Đã đọc nội dung Word, gồm quy tắc BR01–BR27, quyết định mở RV12–RV20, đề xuất 22 bảng và dữ liệu nghiệp vụ. Không có README gốc, AGENTS.md gốc, mã nguồn hoặc file phụ thuộc để kiểm tra.
- File draw.io và Excel review được dẫn trong Word, đề gốc/rubric, nguồn phê duyệt độc lập từ giảng viên và quyết định nhóm đã duyệt chưa có trong workspace. Không dùng các file đó để kết luận. Stack thực tế và phiên bản chưa xác minh.
- Khi bắt đầu soạn thảo, GitHub đặt `main` làm nhánh mặc định và chưa có lịch sử. Bản Word có sẵn được giữ nguyên trong workspace và lưu riêng khỏi bộ tài liệu review.

## Nội dung và số lượng

| Hạng mục | Số lượng |
| --- | ---: |
| Phản hồi giảng viên có truy vết LF → FR → BR → WF → AC | 9/9 |
| FR ghi nhận theo phản hồi, trạng thái CONFIRMED | 8 |
| FR ứng viên baseline, trạng thái PROPOSED | 7 |
| Quy tắc nghiệp vụ | 34 |
| Yêu cầu phi chức năng | 8 |
| Luồng văn bản | 29 |
| Tiêu chí Given–When–Then | 37 |
| Câu hỏi mở | 15 |
| Quyết định | 12 |

- **Đã xác nhận theo phản hồi** Đặt theo loại, đặt định kỳ độc lập, mã Order dùng chung, điểm và voucher, HLV theo giờ, giải do bên vận hành tổ chức và thông tin luật.
- **Ứng viên cần duyệt** Phân sân khi xác nhận, vai trò và phạm vi Staff, giá theo block, thu tại sân/online, loại trực tiếp miễn phí, báo cáo và luật tĩnh.
- **Đã loại hoặc thay thế** Kho chi nhánh và nhật ký tồn, gói tháng và mức giảm theo hạng, khách chọn mã sân, mô hình hóa đơn lấy booking/gói/đăng ký làm nguồn loại trừ theo v1.0. Thiết kế 22 bảng được lưu như nguồn lịch sử.
- **Quyết định chặn** Phân sân và trạng thái vòng đời, giá/thu chuỗi, phạm vi Order, chính sách HLV/dịch vụ, điểm/voucher/hoàn, vai trò giải và rubric. Chi tiết, người quyết định và đánh đổi có ở OQ-001 đến OQ-015.

## Danh sách thay đổi và kiểm tra

Tạo mới 15 file Markdown, gồm 11 tài liệu trong `docs/requirements/`, [chỉ mục](../README.md), [phản hồi giảng viên](LECTURER_FEEDBACK.md), báo cáo này và [AGENTS.md](../../AGENTS.md). Chỉ mục liệt kê tên từng file. Số file hiện có bị sửa là 0.

`git diff --check` được chạy cùng kiểm tra khoảng trắng trực tiếp trên từng file mới. Kiểm tra tài liệu bao gồm metadata, khóa định danh, liên kết tương đối, tham chiếu truy vết, Given–When–Then và SHA-256 của bản Word. Các tiêu chí là đặc tả kiểm thử cho các pha sau.

## Bàn giao

Commit message đề xuất `docs: establish Mission 01 requirements baseline`. Nhóm review qua Pull Request từ `docs/system-design` khi có lịch sử Git và được phép tạo commit/push. Tiếp tục Mission 02 sau khi nhóm phê duyệt.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
