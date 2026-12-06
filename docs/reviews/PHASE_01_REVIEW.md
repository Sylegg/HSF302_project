# Báo cáo rà soát Mission 01

- **Phiên bản** 0.3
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

## Nội dung và số lượng của baseline Mission 01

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

## Danh sách thay đổi và kiểm tra khi lập baseline

Tạo mới 15 file Markdown, gồm 11 tài liệu trong `docs/requirements/`, [chỉ mục](../README.md), [phản hồi giảng viên](LECTURER_FEEDBACK.md), báo cáo này và [AGENTS.md](../../AGENTS.md). Chỉ mục liệt kê tên từng file. Số file hiện có bị sửa là 0.

`git diff --check` được chạy cùng kiểm tra khoảng trắng trực tiếp trên từng file mới. Kiểm tra tài liệu bao gồm metadata, khóa định danh, liên kết tương đối, tham chiếu truy vết, Given–When–Then và SHA-256 của bản Word. Các tiêu chí là đặc tả kiểm thử cho các pha sau.

## Bàn giao baseline ban đầu

Commit message đề xuất `docs: establish Mission 01 requirements baseline`. Nhóm review qua Pull Request từ `docs/system-design` khi có lịch sử Git và được phép tạo commit/push. Tiếp tục Mission 02 sau khi nhóm phê duyệt.

## Bàn giao Mission 01.2A

Thực hiện local ở Level 1, phân loại Major. Người dùng phê duyệt kế hoạch G1 cho sửa tài liệu. Việc phê duyệt G1 không phê duyệt nghiệp vụ. Baseline Git là `4ad0720035572176050368c9c7bc8fe09ef73022` trên `docs/system-design`. Review độc lập sau sửa `NOT_RUN`. 15 OQ tiếp tục mở. Bản sửa chờ xác minh độc lập và duyệt kết quả, chưa xuất bản.

| Finding | Mức reviewer | Vấn đề | Khắc phục | Bằng chứng nội dung | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| FIND-REQ-001 | HIGH | FR đặt sân chủ yếu mô tả trả kết quả tìm. | Giữ FR tạo Booking và tách tra cứu. Tách mục tiêu xét hoàn khỏi thu. Rà 17 FR sau chỉnh. | FR-BOOK-001/002, FR-PAY-001/002, WF-002/003/030, AC-002/038/043 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-002 | HIGH | Khả năng cấu hình rải rác, khó phân biệt nhu cầu với cơ chế quản trị. | Bảng đủ chín nhóm cấu hình, có căn cứ, OQ, trạng thái và điều kiện kiểm tra. | 04_FUNCTIONAL_REQUIREMENTS.md, mục Khả năng quản trị và cấu hình | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-003 | HIGH | BR-001 mô tả Staff nhưng điều kiện và kết quả nói về đăng ký Customer. | Khớp vai trò, điều kiện, kết quả và AC. Tách điều kiện áp voucher từ BR-011 và rà 34 BR cũ. | BR-001 → AC-042, BR-011/035 → AC-012/013 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-004 | HIGH | Chưa có đặc tả vòng đời cho chín đối tượng. | Thêm trạng thái đầu/cuối, chuyển trạng thái, tác nhân, điều kiện, ngoại lệ và tác động. Mỗi bước PROPOSED. | 12_BUSINESS_LIFECYCLES.md | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-005 | HIGH | Thu đủ và hoàn bị gộp, phạm vi thanh toán Order chưa rõ. | Nêu khác biệt thu online/tại sân, ghi thu đủ, đợi đối soát và xét hoàn. So sánh phương án OQ-006/007/011/012. | FR-PAY-001/002, BR-012/032, WF-014/015/016/030, AC-032/043/044 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-006 | MEDIUM | BR-020 nối tới AC-019 về lượt chưa check-in. | Giữ AC-019 và thêm AC-041 cho bàn giao hết giờ. Thêm tình huống đặt, đổi, check-in, Staff ngoài chi nhánh và thuê HLV. | AC-038 đến AC-047; BR-020 → AC-041 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-007 | MEDIUM | Hai hàng Markdown lỗi và liên kết LF quá rộng. | Tạo bảng theo hành vi LF và bảng theo AC, sửa cấu trúc cột và ghi ánh xạ mã. | 10_REQUIREMENTS_TRACEABILITY.md; 9/9 LF | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-008 | MEDIUM | Hồ sơ quyết định thiếu người, ngày, bằng chứng và tác động. | Áp dụng 10 trường theo AGENTS.md v0.3, giữ 12 DEC và thể hiện phần thiếu bằng chứng. | 11_DECISION_LOG.md | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-009 | MEDIUM | Các phương án giải đấu chưa chốt nằm dưới mục ngoài phạm vi. | Tách phần xác nhận theo nguồn, đề xuất bản đầu, nội dung chờ làm rõ và loại trừ có căn cứ. | 02_PROJECT_SCOPE.md, OQ-013 | RESOLVED — PENDING INDEPENDENT VERIFICATION |

| Loại định danh | Trước | Sau |
| --- | --- | --- |
| FR | 15 | 17 |
| BR | 34 | 35 |
| WF | 29 | 30 |
| AC | 37 | 47 |
| OQ | 15 | 15 |
| DEC | 12 | 12 |

Xem [ánh xạ và ma trận truy vết](../requirements/10_REQUIREMENTS_TRACEABILITY.md) và [vòng đời](../requirements/12_BUSINESS_LIFECYCLES.md). Các AC là kịch bản nghiệm thu dự kiến. Chạy trên ứng dụng có trạng thái `NOT_RUN`. Quyết định nghiệp vụ, quyền, thời điểm, thương mại và phạm vi giải đấu vẫn chờ nhóm theo từng OQ.

## Bàn giao Mission 01.2B

Thực hiện Level 1 trên `docs/system-design`, baseline `4ad0720035572176050368c9c7bc8fe09ef73022`. Giữ bản sửa local của Mission 01.2A. Human Project Owner duyệt 15 nhóm quyết định chính và G1 cho sửa tài liệu. Số FR/BR/WF/AC đổi từ 17/35/30/47 thành 17/47/30/58. Giữ 15 OQ và tăng DEC từ 12 lên 27 để ghi nguồn phê duyệt. Baseline toàn nhóm còn DRAFT. Review độc lập của 01.2A là PARTIAL; lần xác minh độc lập sau đồng bộ chưa chạy. Tài liệu chưa xuất bản.

### Xử lý finding còn mở

| Finding | Severity reviewer | Vấn đề | Khắc phục | Bằng chứng | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| FIND-REQ-004 | HIGH | Bản 01.2A còn điểm chuyển trạng thái mâu thuẫn. | Đặc tả lại 9 vòng đời, tách đầu/cuối, chốt trạng thái kết thúc không có đường ra. | 12_BUSINESS_LIFECYCLES.md, bảng bất biến | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-007 | MEDIUM | Liên kết tồn tại nhưng quan hệ hành vi chưa đủ rõ. | Lập bảng chuỗi FR–BR–WF–AC theo kịch bản cụ thể, giữ riêng LF và DEC theo căn cứ. | 10_REQUIREMENTS_TRACEABILITY.md, 20 dòng rà kịch bản | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-010 | Chưa được reviewer gán | FR-AUTH-001 chưa đủ tác nhân/hành vi. | Mô tả Guest/Customer/Admin/Staff, luồng xác thực, quyền và điều kiện thao tác. | FR-AUTH-001, WF-001, AC-001, AC-042, AC-057 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-011 | Chưa được reviewer gán | Đã xác nhận đội bị coi là kết thúc vòng đời. | Đã xác nhận chỉ kết thúc xét duyệt tự động; vẫn có chuyển tiếp đủ điều kiện. | Vòng đời Đăng ký giải, WF-023 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-012 | Chưa được reviewer gán | Quan hệ Booking–Order–Payment phụ thuộc OQ-012. | Đồng bộ đảm bảo hết giữ, tiền muộn, thu tại sân, hoàn riêng và bằng chứng. | Vòng đời ba đối tượng, AC-014, AC-040, AC-043, AC-054 | RESOLVED — PENDING INDEPENDENT VERIFICATION |
| FIND-REQ-013 | Chưa được reviewer gán | Thiếu phân biệt loại quan hệ truy vết. | Phân biệt trực tiếp, một phần và phụ thuộc; ghi giới hạn tại bảng AC. | 10_REQUIREMENTS_TRACEABILITY.md và bảng đối chiếu tình huống | RESOLVED — PENDING INDEPENDENT VERIFICATION |

### Kiểm tra 20 tình huống bằng tài liệu

Hành vi được đối chiếu ở mức đặc tả. Ô phần mở đánh dấu giới hạn của kết luận. Mọi kiểm thử ứng dụng đều NOT_RUN.

| # | Tình huống | Kết quả nghiệp vụ | FR | BR | WF | AC | Phần mở |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Tranh sân cuối | Tối đa một yêu cầu giữ/xác nhận; yêu cầu còn lại nhận hết suất. | FR-BOOK-001 | BR-017, BR-038 | WF-003 | AC-003 | — |
| 2 | Xin hai sân, còn một | Không giữ lẻ sân hay xác nhận Booking. | FR-BOOK-001 | BR-019, BR-038 | WF-003, WF-004 | AC-049 | — |
| 3 | Qua hai khung giá | Cộng giá từng block, giữ giá đã xác nhận. | FR-PRICE-001, FR-BOOK-001 | BR-004, BR-037 | WF-027, WF-003 | AC-027 | OQ-002: làm tròn và giá 0 là phần riêng. |
| 4 | Tiền đến sau hết giữ | Đối soát, giữ Booking hết hiệu lực và không tự xác nhận. | FR-PAY-001, FR-BOOK-001 | BR-045 | WF-014 | AC-054 | OQ-012: cách kết thúc đối soát. |
| 5 | Dịch vụ sau thu | Order đã thu 300.000 VND giữ nguyên, lập Order 90.000 VND riêng. | FR-ORDER-001, FR-SERVICE-001 | BR-007, BR-040, BR-041 | WF-007, WF-008, WF-009 | AC-050 | — |
| 6 | Chuỗi có buổi trùng | Xem trước, chọn thay/loại và kiểm lại những buổi chọn. | FR-REC-001 | BR-006, BR-033 | WF-006 | AC-006 | OQ-005/006: giới hạn cửa sổ và online từng buổi. |
| 7 | Hủy một buổi chuỗi đã thu | Chỉ giải phóng buổi đó; xét hoàn theo mốc 24 giờ của buổi. | FR-REC-001, FR-PAY-002 | BR-034, BR-046 | WF-016, WF-030 | AC-016, AC-030 | OQ-011: nếu hoàn một phần thì cách xử lý voucher còn mở. |
| 8 | Đổi sang buổi khác giá | Chưa thu tính lại; đã thu khác giá qua hủy/xét hoàn/giao dịch mới; giữ suất cũ đến khi đủ điều kiện đổi. | FR-BOOK-001, FR-PAY-002 | BR-023, BR-046 | WF-017, WF-030 | AC-039, AC-056 | OQ-004: đổi trong cửa sổ không hoàn. |
| 9 | Sân đã phân gặp sự cố | Staff/Admin chọn sân cùng loại đủ điều kiện; không có thì chuyển xử lý dịch vụ không cung cấp. | FR-COURT-001, FR-BOOK-001 | BR-003, BR-005, BR-017, BR-046 | WF-004, WF-021, WF-030 | AC-048, AC-055 | — |
| 10 | Khách không đến | Sau 15 phút chưa check-in, Staff/Admin có thể ghi no-show, giải phóng và không hoàn. | FR-BOOK-001, FR-PAY-002 | BR-021, BR-046 | WF-020 | AC-020 | — |
| 11 | Tranh lịch một HLV | Tối đa một lượt độc lập được xác nhận. | FR-COACH-001 | BR-028 | WF-010 | AC-010 | — |
| 12 | Hai Order tranh voucher | Tối đa một Order giữ/ghi dùng hợp lệ ở mốc áp dụng. | FR-VOUCHER-001 | BR-030, BR-035 | WF-013 | AC-013 | OQ-011: Order tại sân chưa trả. |
| 13 | Hoàn sau khi đã cộng điểm | Tính lại theo tiền đủ điều kiện còn lại, chống điều chỉnh lặp. | FR-LOYALTY-001, FR-PAY-002 | BR-010, BR-043 | WF-011, WF-030 | AC-052 | OQ-010: điểm đã tiêu/số dư thiếu. |
| 14 | Đổi giờ tác động Booking xác nhận | Từ chối lưu đến khi xử lý lượt ảnh hưởng. | FR-BRANCH-001 | BR-037 | WF-026 | AC-026 | — |
| 15 | Staff thao tác chéo chi nhánh | Từ chối và không ghi Booking hoặc thao tác vận hành. | FR-AUTH-001, FR-BOOK-001 | BR-001 | WF-005, WF-018 | AC-042 | — |
| 16 | Giải trùng Booking | Không ghi đè Booking đang hiệu lực, yêu cầu xếp lại. | FR-EVENT-001, FR-COURT-001 | BR-003, BR-017 | WF-024 | AC-024 | — |
| 17 | Admin khóa Customer có lịch tương lai | Chặn đăng nhập; chưa xác định tác động tới Booking đã có. | FR-AUTH-001, FR-BOOK-001 | — | WF-001 | AC-057 | OQ-001: xử lý Booking tương lai. |
| 18 | Gửi lại sau lỗi mạng | Cùng yêu cầu không tạo Booking hoặc lần thu thành công thứ hai. | FR-BOOK-001, FR-PAY-001 | BR-031, BR-038 | WF-003, WF-014, WF-015 | AC-014, AC-015, AC-038 | — |
| 19 | Có sân, HLV đã bận | Không xác nhận tổ hợp hoặc bỏ HLV khỏi yêu cầu. | FR-BOOK-001, FR-COACH-001 | BR-028, BR-042 | WF-003, WF-010 | AC-051 | — |
| 20 | Hoàn với voucher đã đổi | Hoàn đủ đạt điều kiện khôi phục voucher còn hạn, không tự trả điểm đổi. | FR-VOUCHER-001, FR-PAY-002 | BR-044, BR-046 | WF-013, WF-030 | AC-053 | OQ-011: hoàn một phần. |

### Kiểm tra 15 bất biến bằng tài liệu

| # | Bất biến | FR | BR | WF | AC | Vòng đời hoặc phạm vi |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Không trùng sân hiệu lực | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 | BR-017 | WF-003, WF-021, WF-024 | AC-003, AC-021, AC-024 | Phân bổ sân |
| 2 | Không trùng HLV độc lập | FR-COACH-001 | BR-028 | WF-010 | AC-010, AC-037 | Lượt thuê HLV |
| 3 | Giữ nhiều sân nguyên tử | FR-BOOK-001 | BR-038 | WF-003, WF-004 | AC-049 | Booking, Phân bổ sân |
| 4 | Giữ sân/HLV chung nguyên tử | FR-BOOK-001, FR-COACH-001 | BR-042 | WF-003, WF-010 | AC-051 | Booking, Lượt thuê HLV |
| 5 | Giữ suất cũ đến khi đổi được | FR-BOOK-001 | BR-023 | WF-017 | AC-017, AC-039, AC-056 | Booking |
| 6 | Giữ số tiền lịch sử | FR-ORDER-001, FR-PRICE-001 | BR-004, BR-040 | WF-007, WF-027 | AC-027, AC-050 | Order, Booking |
| 7 | Không thu thành công lặp | FR-PAY-001 | BR-012, BR-031 | WF-014, WF-015 | AC-014, AC-015 | Payment, Order |
| 8 | Không dùng voucher lặp | FR-VOUCHER-001 | BR-030, BR-035 | WF-013 | AC-013 | Voucher |
| 9 | Không ghi điểm lặp | FR-LOYALTY-001 | BR-010, BR-043 | WF-011 | AC-011, AC-052 | Order, Payment và lịch sử điểm tại WF-011 |
| 10 | Hoàn không vượt phần đủ điều kiện | FR-PAY-002 | BR-032 | WF-030 | AC-044, AC-058 | Payment |
| 11 | Không ghi hoàn xong khi chưa có bằng chứng | FR-PAY-002 | BR-032 | WF-030 | AC-043, AC-055 | Payment |
| 12 | Không thao tác chéo chi nhánh trái quyền | FR-AUTH-001, FR-BOOK-001 | BR-001 | WF-001, WF-005, WF-018 | AC-042 | Booking, điều kiện tác nhân |
| 13 | Giải/bảo trì không ghi đè lượt xác nhận | FR-COURT-001, FR-EVENT-001 | BR-003, BR-017 | WF-021, WF-024 | AC-021, AC-024 | Phân bổ sân, Trận đấu |
| 14 | Không sinh lại buổi định kỳ đã hủy | FR-REC-001 | BR-033, BR-034 | WF-006, WF-016 | AC-006, AC-031 | Booking và định danh buổi tại WF-006 |
| 15 | Tiền muộn không phục hồi Booking | FR-PAY-001, FR-BOOK-001 | BR-045 | WF-014 | AC-054 | Booking, Payment, Phân bổ sân |

### Quyết định và giới hạn

Xem [15 nhóm OQ và phân loại BLOCKING/NON_BLOCKING](../requirements/08_OPEN_QUESTIONS.md) cùng [DEC-013 đến DEC-027](../requirements/11_DECISION_LOG.md). Dùng quyết định Human Project Owner qua người dùng làm căn cứ. Word v1.0 và phản hồi chuyển giao giữ riêng làm nguồn lịch sử. Chưa kiểm chứng rubric, hồ sơ phản hồi trực tiếp, tài liệu draw.io hay bảng review Excel. Không suy ra năng lực sản phẩm tham chiếu thị trường. Chưa chạy ứng dụng, SQL Server hoặc thử đồng thời ở runtime.

### Kết quả Independent Review — Mission 01.2B

**Independent Review: PARTIAL.** Theo báo cáo của Independent Reviewer, reviewer đối chiếu `docs1.rar` với archive 01.2A và xác nhận 14 tài liệu đã cập nhật, đủ 15/15 nhóm quyết định chính, giữ đủ mã cũ, Word v1.0 và `LECTURER_FEEDBACK.md`.

| Finding | Kết quả hoặc mức độ reviewer | Theo dõi |
| --- | --- | --- |
| FIND-REQ-010, FIND-REQ-011, FIND-REQ-013 | PASS | Đã đạt trong phạm vi review. |
| FIND-REQ-004, FIND-REQ-007, FIND-REQ-012 | PARTIAL | Giữ mở phần vòng đời, truy vết ngữ nghĩa và phối hợp Booking, Order, Payment. |
| FIND-REQ-014 | HIGH | Làm rõ trạng thái kết thúc Order khi Booking bị hủy, no-show hoặc dịch vụ không được cung cấp. |
| FIND-REQ-015 | HIGH | Làm rõ cách xử lý voucher và tiền đến muộn sau khi giải phóng giữ chỗ. |
| FIND-REQ-016 | MEDIUM | Rà mức ưu tiên SHOULD của AUTH, BRANCH, COURT và PRICE. |
| FIND-REQ-017 | MEDIUM | Kiểm xung đột trên toàn bộ phân bổ sân còn hiệu lực, gồm online hold. |

Human Project Owner chấp nhận bộ tài liệu để đưa ra Team Review và cấp quyền xuất bản lên Draft PR #1. Baseline vẫn là **DRAFT — FOR TEAM REVIEW**. Các finding mở được giữ trong backlog và phải xử lý trước khi hoàn thiện thiết kế hoặc triển khai phần phụ thuộc. Phê duyệt toàn nhóm vẫn đang chờ.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Soạn bản đầu cho Mission 01.
- 2026-12-06 · 0.2 · Rà soát và khắc phục tài liệu Mission 01.2A.
- 2026-12-06 · 0.3 · Đồng bộ quyết định chính cho Mission 01.2B.
