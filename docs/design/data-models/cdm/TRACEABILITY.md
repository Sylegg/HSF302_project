# Truy vết CDM và đối chiếu kịch bản

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Thực thể](ENTITY_CATALOG.md) · [Quan hệ](RELATIONSHIPS.md) · [Ma trận Sequence](../../sequence-diagrams/TRACEABILITY.md)

Nguồn có thể mô tả trực tiếp hoặc cung cấp bối cảnh nơi dữ liệu được dùng. Maintenance hỗ trợ lịch dùng chung trong AD-02/11 và SD-02/12. UC-018 mô tả thao tác ghi bảo trì.

## Thực thể và nguồn

| Thực thể | FR | BR | UC | AD | SD |
| --- | --- | --- | --- | --- | --- |
| ACC · Account | FR-AUTH-001 | BR-001, BR-024, BR-036 | UC-001, UC-004 | AD-01, AD-05 | SD-01, SD-05 |
| BRN · Branch | FR-BRANCH-001 | BR-001, BR-002, BR-037 | UC-005 | AD-02, AD-05 | SD-02, SD-05 |
| CTY · Court Type | FR-COURT-001, FR-BOOK-002 | BR-004, BR-005, BR-019 | UC-006, UC-008 | AD-02 | SD-02 |
| CRT · Court | FR-COURT-001, FR-BOOK-001 | BR-003, BR-005, BR-017 | UC-006, UC-017, UC-018 | AD-02, AD-05, AD-11 | SD-02, SD-05, SD-12 |
| HRS · Operating Hours | FR-BRANCH-001, FR-BOOK-002 | BR-002, BR-016, BR-037 | UC-005, UC-008 | AD-02 | SD-02 |
| PRC · Pricing Rule | FR-PRICE-001, FR-BOOK-001 | BR-004, BR-016, BR-037 | UC-007, UC-008, UC-009 | AD-02 | SD-02 |
| ALL · Court Allocation | FR-COURT-001, FR-BOOK-001, FR-EVENT-001 | BR-003, BR-005, BR-017, BR-019, BR-038, BR-045 | UC-009, UC-017, UC-018, UC-034 | AD-02, AD-04, AD-11 | SD-02, SD-04, SD-12 |
| MNT · Maintenance | FR-COURT-001 | BR-003, BR-017 | UC-018 | AD-02, AD-11 | SD-02, SD-12 |
| BKG · Booking | FR-BOOK-001, FR-REC-001 | BR-005, BR-018, BR-019, BR-022, BR-023, BR-025, BR-038 | UC-009, UC-011, UC-012, UC-013, UC-014, UC-015, UC-016 | AD-02, AD-03, AD-05, AD-06 | SD-02, SD-03, SD-05, SD-06 |
| SER · Recurring Series | FR-REC-001 | BR-006, BR-033, BR-034 | UC-010, UC-012, UC-013 | AD-03, AD-06 | SD-03, SD-06 |
| SLT · Recurring Slot | FR-REC-001 | BR-006, BR-033 | UC-010 | AD-03 | SD-03 |
| OCC · Recurring Occurrence | FR-REC-001, FR-BOOK-001 | BR-006, BR-018, BR-033, BR-034 | UC-010, UC-012, UC-013 | AD-03, AD-06 | SD-03, SD-06 |
| ORD · Order | FR-ORDER-001, FR-PAY-001, FR-LOYALTY-001 | BR-007, BR-010, BR-012, BR-025, BR-040 | UC-019, UC-021, UC-025, UC-026 | AD-04, AD-07, AD-09 | SD-04, SD-07, SD-09 |
| ITM · Order Item | FR-ORDER-001, FR-SERVICE-001, FR-COACH-001 | BR-007, BR-009, BR-040, BR-041 | UC-021, UC-022, UC-024 | AD-07, AD-08 | SD-07, SD-08 |
| SVC · Service | FR-SERVICE-001 | BR-008, BR-041 | UC-020, UC-021, UC-022 | AD-07 | SD-07 |
| OFR · Branch Service Offering | FR-SERVICE-001, FR-ORDER-001 | BR-008, BR-040, BR-041 | UC-020, UC-021 | AD-07 | SD-07 |
| COA · Coach | FR-COACH-001 | BR-009, BR-028, BR-042 | UC-023, UC-024 | AD-08 | SD-08 |
| CRS · Coach Reservation | FR-COACH-001, FR-BOOK-001, FR-ORDER-001 | BR-007, BR-009, BR-028, BR-042 | UC-024 | AD-08 | SD-08 |
| PAT · Payment Attempt | FR-PAY-001 | BR-012, BR-031, BR-045 | UC-025, UC-026, UC-027 | AD-04, AD-10 | SD-04, SD-05, SD-10 |
| FTX · Financial Transaction | FR-PAY-001, FR-PAY-002 | BR-012, BR-031, BR-032, BR-044, BR-045, BR-046 | UC-025, UC-027, UC-028 | AD-04, AD-10 | SD-04, SD-10 |
| PIN · Point Transaction | FR-LOYALTY-001, FR-VOUCHER-001, FR-PAY-002 | BR-010, BR-011, BR-029, BR-043 | UC-028, UC-030 | AD-07, AD-09, AD-10 | SD-07, SD-09, SD-10 |
| VOF · Voucher Offer | FR-VOUCHER-001 | BR-011, BR-029, BR-035 | UC-029, UC-030 | AD-09 | SD-09 |
| VOU · Voucher | FR-VOUCHER-001 | BR-011, BR-029, BR-030, BR-035, BR-044 | UC-030, UC-031 | AD-09, AD-10 | SD-09, SD-10 |
| VUS · Voucher Usage | FR-VOUCHER-001, FR-PAY-001, FR-PAY-002 | BR-030, BR-035, BR-044, BR-045 | UC-025, UC-027, UC-028, UC-031 | AD-04, AD-09, AD-10 | SD-04, SD-09, SD-10 |
| EVT · Tournament | FR-EVENT-001 | BR-013, BR-026, BR-027, BR-047 | UC-032, UC-033, UC-034, UC-035 | AD-11 | SD-11, SD-12 |
| TEM · Team | FR-EVENT-001 | BR-027, BR-047 | UC-033, UC-034 | AD-11 | SD-11, SD-12 |
| MBR · Team Member | FR-EVENT-001 | BR-047 | UC-033, UC-034 | AD-11 | SD-11, SD-12 |
| MAT · Match | FR-EVENT-001, FR-COURT-001 | BR-003, BR-017, BR-026 | UC-034, UC-035 | AD-11 | SD-12 |
| RES · Match Result Revision | FR-EVENT-001 | BR-026 | UC-035 | AD-11 | SD-12 |
| ADV · Match Progression | FR-EVENT-001 | BR-026 | UC-034, UC-035 | AD-11 | SD-12 |

## Quan hệ và nguồn hành vi

BR trỏ tới hành vi cụ thể. FR liên quan theo các đầu quan hệ xem bảng thực thể. AD và SD có thể là ngữ cảnh dùng quan hệ.

| Quan hệ | FR theo BR | BR | UC | AD | SD |
| --- | --- | --- | --- | --- | --- |
| R-01 | FR-AUTH-001, FR-BOOK-001 | BR-001 | UC-004 | AD-05 | SD-05 |
| R-02 | FR-BOOK-001, FR-BOOK-002, FR-COURT-001, FR-EVENT-001 | BR-005, BR-017 | UC-006, UC-009 | AD-02 | SD-02 |
| R-03 | FR-BOOK-001, FR-BOOK-002 | BR-005, BR-019 | UC-006, UC-009 | AD-02 | SD-02 |
| R-04 | FR-BOOK-001, FR-BOOK-002, FR-BRANCH-001, FR-PRICE-001 | BR-002, BR-016, BR-037 | UC-005, UC-008 | AD-02 | SD-02 |
| R-05 | FR-BOOK-001, FR-BRANCH-001, FR-PRICE-001 | BR-004, BR-037 | UC-007, UC-008 | AD-02 | SD-02 |
| R-06 | FR-BOOK-001, FR-BRANCH-001, FR-PRICE-001 | BR-004, BR-037 | UC-007, UC-008 | AD-02 | SD-02 |
| R-07 | FR-BOOK-001, FR-BOOK-002, FR-COACH-001 | BR-005, BR-009, BR-019 | UC-009, UC-024 | AD-02, AD-08 | SD-02, SD-08 |
| R-08 | FR-BOOK-001, FR-BOOK-002 | BR-005, BR-019 | UC-009 | AD-02 | SD-02 |
| R-09 | FR-AUTH-001, FR-BOOK-001, FR-ORDER-001 | BR-022, BR-024 | UC-009, UC-011 | AD-02, AD-05 | SD-02, SD-05 |
| R-10 | FR-AUTH-001, FR-BOOK-001, FR-REC-001 | BR-001, BR-022, BR-033 | UC-009, UC-010, UC-011 | AD-02, AD-03, AD-05 | SD-02, SD-03, SD-05 |
| R-11 | FR-BOOK-001, FR-COURT-001, FR-EVENT-001, FR-PAY-001, FR-VOUCHER-001 | BR-017, BR-038, BR-045 | UC-009, UC-018, UC-034 | AD-02, AD-04, AD-11 | SD-02, SD-04, SD-12 |
| R-12 | FR-BOOK-001, FR-BOOK-002, FR-COURT-001, FR-EVENT-001, FR-PAY-001, FR-VOUCHER-001 | BR-005, BR-017, BR-019, BR-038, BR-045 | UC-009, UC-017 | AD-02, AD-04 | SD-02, SD-04 |
| R-13 | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 | BR-003, BR-017, BR-026 | UC-034, UC-035 | AD-11 | SD-12 |
| R-14 | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 | BR-003, BR-017 | UC-018 | AD-02, AD-11 | SD-02, SD-12 |
| R-15 | FR-REC-001 | BR-006, BR-033 | UC-010 | AD-03 | SD-03 |
| R-16 | FR-REC-001 | BR-006, BR-033, BR-034 | UC-010, UC-013 | AD-03, AD-06 | SD-03, SD-06 |
| R-17 | FR-BOOK-001, FR-REC-001 | BR-018, BR-033, BR-034 | UC-010, UC-012, UC-013 | AD-03, AD-06 | SD-03, SD-06 |
| R-18 | FR-BOOK-001, FR-REC-001 | BR-006, BR-019 | UC-010 | AD-03 | SD-03 |
| R-19 | FR-BOOK-001, FR-BOOK-002, FR-REC-001 | BR-005, BR-006, BR-019 | UC-010 | AD-03 | SD-03 |
| R-20 | FR-AUTH-001, FR-BOOK-001, FR-ORDER-001, FR-REC-001 | BR-001, BR-006, BR-024 | UC-010 | AD-03 | SD-03 |
| R-21 | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 | BR-007, BR-040 | UC-009, UC-011, UC-019 | AD-02, AD-07 | SD-02, SD-07 |
| R-22 | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 | BR-007, BR-040 | UC-019, UC-021 | AD-07 | SD-07 |
| R-23 | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 | BR-001, BR-007, BR-040 | UC-019, UC-021, UC-026 | AD-05, AD-07 | SD-05, SD-07 |
| R-24 | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-LOYALTY-001, FR-ORDER-001 | BR-007, BR-010, BR-022, BR-024 | UC-011, UC-019, UC-021 | AD-05, AD-07, AD-09 | SD-05, SD-07, SD-09 |
| R-25 | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 | BR-001, BR-007, BR-022, BR-040 | UC-011, UC-019, UC-021 | AD-03, AD-05, AD-07 | SD-03, SD-05, SD-07 |
| R-26 | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001, FR-SERVICE-001 | BR-007, BR-040, BR-041 | UC-019, UC-021, UC-022 | AD-07 | SD-07 |
| R-27 | FR-SERVICE-001 | BR-008, BR-041 | UC-020, UC-021 | AD-07 | SD-07 |
| R-28 | FR-SERVICE-001 | BR-008, BR-041 | UC-020, UC-021 | AD-07 | SD-07 |
| R-29 | FR-ORDER-001, FR-REC-001, FR-SERVICE-001 | BR-008, BR-040, BR-041 | UC-021, UC-022 | AD-07 | SD-07 |
| R-30 | FR-COACH-001 | BR-009, BR-028 | UC-023, UC-024 | AD-08 | SD-08 |
| R-31 | FR-BOOK-001, FR-COACH-001 | BR-009, BR-028, BR-042 | UC-024 | AD-08 | SD-08 |
| R-32 | FR-BOOK-001, FR-COACH-001 | BR-009, BR-028, BR-042 | UC-009, UC-024 | AD-02, AD-08 | SD-02, SD-08 |
| R-33 | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 | BR-007, BR-009, BR-040 | UC-021, UC-024 | AD-07, AD-08 | SD-07, SD-08 |
| R-34 | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 | BR-012, BR-031, BR-045 | UC-025, UC-026, UC-027 | AD-04, AD-05, AD-10 | SD-04, SD-05, SD-10 |
| R-35 | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 | BR-012, BR-031, BR-045 | UC-025, UC-027 | AD-04, AD-10 | SD-04, SD-10 |
| R-36 | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 | BR-012, BR-031, BR-045 | UC-025, UC-027 | AD-04, AD-10 | SD-04, SD-10 |
| R-37 | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 | BR-012, BR-031, BR-045 | UC-025, UC-026, UC-027 | AD-04, AD-05, AD-10 | SD-04, SD-05, SD-10 |
| R-38 | FR-BOOK-001, FR-PAY-002, FR-VOUCHER-001 | BR-032, BR-044, BR-046 | UC-028 | AD-10 | SD-10 |
| R-39 | FR-LOYALTY-001, FR-PAY-002 | BR-010, BR-043 | UC-028, UC-030 | AD-07, AD-09, AD-10 | SD-07, SD-09, SD-10 |
| R-40 | FR-LOYALTY-001, FR-PAY-002, FR-VOUCHER-001 | BR-010, BR-011, BR-043 | UC-028, UC-030 | AD-09, AD-10 | SD-09, SD-10 |
| R-41 | FR-LOYALTY-001, FR-PAY-002 | BR-032, BR-043 | UC-028 | AD-09, AD-10 | SD-09, SD-10 |
| R-42 | FR-ORDER-001, FR-VOUCHER-001 | BR-011, BR-029, BR-035 | UC-029, UC-030 | AD-09 | SD-09 |
| R-43 | FR-ORDER-001, FR-VOUCHER-001 | BR-011, BR-029, BR-035 | UC-030, UC-031 | AD-09 | SD-09 |
| R-44 | FR-VOUCHER-001 | BR-011, BR-029 | UC-030 | AD-09 | SD-09 |
| R-45 | FR-ORDER-001, FR-PAY-002, FR-VOUCHER-001 | BR-030, BR-035, BR-044 | UC-031 | AD-04, AD-09, AD-10 | SD-04, SD-09, SD-10 |
| R-46 | FR-ORDER-001, FR-VOUCHER-001 | BR-030, BR-035 | UC-031 | AD-04, AD-09 | SD-04, SD-09 |
| R-47 | FR-PAY-002, FR-VOUCHER-001 | BR-032, BR-044 | UC-028, UC-031 | AD-09, AD-10 | SD-09, SD-10 |
| R-48 | FR-EVENT-001 | BR-013, BR-027 | UC-032, UC-034 | AD-11 | SD-11, SD-12 |
| R-49 | FR-AUTH-001, FR-BOOK-001, FR-EVENT-001 | BR-001, BR-013 | UC-032, UC-034, UC-035 | AD-11 | SD-11, SD-12 |
| R-50 | FR-EVENT-001 | BR-027, BR-047 | UC-033, UC-034 | AD-11 | SD-11, SD-12 |
| R-51 | FR-EVENT-001 | BR-013, BR-047 | UC-033 | AD-11 | SD-11 |
| R-52 | FR-EVENT-001 | BR-047 | UC-033, UC-034 | AD-11 | SD-11, SD-12 |
| R-53 | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 | BR-003, BR-017, BR-026 | UC-034, UC-035 | AD-11 | SD-12 |
| R-54 | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 | BR-017, BR-026, BR-047 | UC-034, UC-035 | AD-11 | SD-12 |
| R-55 | FR-EVENT-001 | BR-026 | UC-035 | AD-11 | SD-12 |
| R-56 | FR-EVENT-001 | BR-026 | UC-035 | AD-11 | SD-12 |
| R-57 | FR-EVENT-001 | BR-026 | UC-034, UC-035 | AD-11 | SD-12 |
| R-58 | FR-EVENT-001 | BR-026 | UC-034, UC-035 | AD-11 | SD-12 |
| R-59 | FR-EVENT-001 | BR-026 | UC-034, UC-035 | AD-11 | SD-12 |

## Đối chiếu 20 kịch bản

**Bao phủ mô hình** nghĩa là có thực thể và quan hệ đủ để lưu thông tin nghiệp vụ. **Bao phủ có điều kiện** nghĩa là giữ được thông tin nhưng cách xử lý ngoại lệ còn chờ quyết định. Đây là đối chiếu tài liệu.

| # | Kịch bản | Thực thể | Quan hệ | Kết quả và giới hạn |
| --- | --- | --- | --- | --- |
| 01 | Customer đặt nhiều sân | BKG, ALL, CRT, CTY, ACC, ORD | R-07, R-08, R-09, R-11, R-12, R-21 | Bao phủ mô hình. Kiểm cùng loại/chi nhánh/khoảng, số phân bổ hiệu lực bằng số sân yêu cầu, một Order chính. Không ghi lẻ. |
| 02 | Staff ghi walk-in không tài khoản | BKG, ORD, ACC, BRN | R-01, R-09, R-10, R-21, R-23, R-24, R-25 | Bao phủ mô hình. Tên và điện thoại ở ngữ cảnh walk-in. Account của Staff là người thao tác. Quan hệ Customer của Booking và Order có thể trống. |
| 03 | Tranh một sân còn lại | CRT, ALL, BKG | R-11, R-12 | Bao phủ mô hình. Dùng một lịch hiệu lực, kiểm và ghi trong cùng thao tác được bảo vệ. Chỉ một yêu cầu có thể giữ, yêu cầu thất bại không ghi lẻ. |
| 04 | Giữ online hết hạn | BKG, ALL, VUS, ORD | R-11, R-12, R-21, R-45, R-46 | Bao phủ mô hình. Giữ lịch sử phân bổ và mốc hết hạn, loại giữ hết hiệu lực khỏi lịch chiếm sân. Trả voucher nếu áp dụng, không xóa chứng cứ. |
| 05 | Tiền đến sau hết giữ | PAT, FTX, ORD, BKG, ALL | R-12, R-34, R-35, R-36, R-37 | Bao phủ có điều kiện. Ghi thực nhận đã xác minh hoặc ngoại lệ có chứng cứ, không tự ghi thu hợp lệ cho Booking hết giữ, không phục hồi sân. OQ-012 chi phối xử lý tiếp. |
| 06 | Khoản thu khác sau khi Order đã thu | PAT, FTX, ORD | R-34, R-35, R-36, R-37 | Bao phủ có điều kiện. Một liên kết thu hợp lệ duy nhất và phải cùng Order với lần thử nếu đã đối chiếu. Lưu khoản thu khác tham chiếu cùng chứng cứ riêng để đối soát. Callback lặp không tạo thêm khoản. Xử lý tiền dư vẫn mở. |
| 07 | Chuỗi sinh nhiều buổi | SER, SLT, OCC, BKG, ORD | R-15, R-16, R-17, R-18, R-19, R-21 | Bao phủ mô hình. Mẫu nhiều thứ/khung còn tồn tại. Mỗi buổi gốc đã sinh có Booking và Order riêng, giá theo ngày giờ thực. |
| 08 | Buổi lặp đã hủy không sinh lại | SLT, OCC, BKG | R-16, R-17 | Bao phủ mô hình. Giữ buổi gốc và lịch sử hủy, kiểm định danh gốc khi xử lý lại. Đổi ngày giờ không thay định danh. |
| 09 | Booking đã thu thêm dịch vụ | BKG, ORD, ITM, OFR, FTX | R-21, R-22, R-26, R-29, R-37 | Bao phủ mô hình. Giữ Order sân 300.000 VND, đơn giá và khoản thu gốc. Tạo Order khác 90.000 VND cho vợt 60.000 và nước 30.000. |
| 10 | Order dịch vụ độc lập đủ điều kiện điểm | ORD, ACC, ITM, FTX, PIN | R-23, R-24, R-26, R-37, R-39, R-40 | Bao phủ mô hình. Order không có Booking vẫn có thể đủ điều kiện khi Customer có tài khoản, đã thu và hoàn tất phục vụ. Chỉ cộng một lần sau khi kiểm nguồn và cùng Customer. UC-R-001 vẫn mở. |
| 11 | Booking có thuê HLV | BKG, COA, CRS, ITM, ALL | R-12, R-30, R-31, R-32, R-33 | Bao phủ mô hình. HLV đúng chi nhánh, khoảng thuê nằm trong buổi, phí có lịch sử. Đặt chung kiểm giữ đủ sân và HLV hoặc rollback. |
| 12 | Booking đã thu hủy hoặc đổi | BKG, ALL, ORD, FTX | R-12, R-21, R-37, R-38 | Bao phủ có điều kiện. Giữ lịch sử giá, hủy và thu gốc. Đổi giữ được suất mới trước khi bỏ cũ; cùng giá giữ tiền cũ. Khác giá đi theo luồng hủy, xét hoàn, giao dịch mới. Ngoại lệ cửa sổ không hoàn vẫn mở. |
| 13 | Hoàn tiền ảnh hưởng điểm | FTX, PIN, ORD, ACC | R-37, R-38, R-39, R-40, R-41 | Bao phủ có điều kiện. Hoàn có gốc, bằng chứng và trần. Tính điều chỉnh một lần từ phần đủ điều kiện còn lại. Điểm đã tiêu hoặc số dư thiếu còn mở. |
| 14 | Giải phóng hoặc khôi phục voucher | VOU, VUS, FTX, PIN, ORD | R-44, R-45, R-46, R-47 | Bao phủ có điều kiện. Kiểm cùng Customer của Order và voucher. Lưu lần giữ, dùng, trả hoặc khôi phục theo nguồn. Hoàn đủ đủ điều kiện có thể khôi phục voucher còn hạn, không tự trả điểm đổi. Hoàn một phần còn mở. |
| 15 | Giải hoặc bảo trì trùng lịch Booking | CRT, ALL, BKG, MAT, MNT | R-11, R-12, R-13, R-14 | Bao phủ mô hình. Dùng cùng lịch sân hiệu lực và kiểm xung đột toàn khoảng. Sân của trận cùng Branch với Tournament. Mỗi Allocation một mục đích, không ghi đè phân bổ hiệu lực. |
| 16 | Người chơi tham gia hai đội trong cùng giải | EVT, TEM, MBR | R-50, R-52 | Bao phủ có điều kiện. Ràng buộc duy nhất theo người trong phạm vi giải; xác nhận có đúng hai người và còn sức chứa. Định danh cụ thể theo OQ-013. |
| 17 | Đội thắng tiến vòng | MAT, TEM, RES, ADV | R-54, R-55, R-56, R-57, R-58, R-59 | Bao phủ mô hình. Ghi kết quả và đường đi một lần cho cùng trận. Trận nguồn và đích cùng Tournament. BYE đưa đội vào trận đích, không tạo trận hoặc chiếm sân chỉ cho BYE; không ghi đè trận đã đấu. |
| 18 | Staff thao tác ngoài chi nhánh | ACC, BRN, BKG, ORD, EVT | R-01, R-07, R-10, R-23, R-25, R-48, R-49 | Bao phủ mô hình. Kiểm Branch được giao với chi nhánh đối tượng trước khi thay đổi. Admin thao tác với ngữ cảnh chi nhánh và quyền toàn hệ thống. |
| 19 | Đổi biểu giá sau khi đặt xác nhận | PRC, BKG, ORD, ITM | R-05, R-06, R-07, R-21, R-26 | Bao phủ mô hình. Áp giá hiệu lực mới cho yêu cầu mới. Giá nghiệp vụ đã xác nhận và số tiền/đơn giá lịch sử vẫn giữ nguyên. |
| 20 | Order sau hủy hoặc no-show | BKG, ORD, ALL, FTX | R-12, R-21, R-22, R-37, R-38 | Bao phủ có điều kiện. Booking, phân bổ, tiền và Order có lịch sử riêng. No-show không hoàn theo lý do no-show. Trạng thái kết thúc Order ở FIND-REQ-014, chưa tự suy ra. |

## Đề xuất thiết kế và căn cứ

| Đề xuất CDM | Căn cứ | Phần để mở |
| --- | --- | --- |
| Tách Account thao tác khỏi Customer sử dụng dịch vụ; walk-in lưu liên hệ trong ngữ cảnh nghiệp vụ. | DEC-013, BR-001, BR-022, SD-05 | OQ-001: định danh và cơ chế OTP/phiên. |
| Court Allocation là lịch dùng chung, đúng một mục đích; hold thuộc phân bổ Booking có hạn. | DEC-015, DEC-024, BR-017, BR-038, BR-045, AD-02, AD-04, AD-11 | FIND-REQ-017: bảo đảm module dùng cùng phạm vi phân bổ hiệu lực. |
| Tách mẫu slot lặp và buổi gốc khỏi lịch hiện hành của Booking. | DEC-017, DEC-018, BR-006, BR-033, BR-034, SD-03 | OQ-005, OQ-006: cửa sổ đặt trước và online cho các buổi tương lai. |
| Một khái niệm Order với ba vai trò; giữ giá và tiền lịch sử ở giao dịch. | DEC-019, DEC-020, BR-007, BR-040, BR-041, SD-07 | OQ-007, OQ-008, FIND-REQ-014: kết thúc Order và dịch vụ trước thu online. |
| Tách Payment Attempt khỏi Financial Transaction. Thực nhận, ngữ cảnh và khoản thu được ghi cho Order là các sự kiện/quan hệ khác nhau. | DEC-024, BR-012, BR-031, BR-032, BR-045, SD-04, SD-10 | OQ-012, FIND-REQ-015: xử lý khoản dư/muộn sau đối soát. |
| Điểm giữ nguồn Order, hoàn hoặc đổi; voucher giữ lịch sử sử dụng theo Order. | DEC-022, DEC-023, BR-010, BR-030, BR-043, BR-044, AD-09, SD-09 | UC-R-001, OQ-010, OQ-011: kỹ thuật nối sự kiện Order độc lập, điểm đã tiêu và hoàn một phần. |
| Team đại diện hồ sơ đăng ký; Match Result Revision và Match Progression giữ lịch sử và nhánh đấu. | DEC-025, BR-026, BR-047, AD-11, SD-11, SD-12 | OQ-013: định danh người chơi, rút đội và điểm số. |

## Điều kiện bàn giao LDM

- **BLOCKING cho CDM** · Chưa có quyết định còn mở buộc trì hoãn toàn bộ mô hình.
- **BLOCKING cho phần LDM phụ thuộc** · OQ-013 cần định danh người chơi để chốt cách thực thi một người một đội. OQ-001 cần quyết định về tính duy nhất của định danh và phạm vi dữ liệu xác minh trước khi chốt ràng buộc tài khoản hoặc cấu trúc OTP.
- **BLOCKING cho phần ngoại lệ tài chính phụ thuộc** · Kết thúc Order, tiền dư/muộn, điểm đã tiêu và phân bổ hoàn một phần vẫn cần quyết định theo OQ-010/011/012 và FIND-REQ-014/015. Các quan hệ giữ chứng cứ và áp khoản thu hợp lệ đã có thể tiếp tục mô hình hóa.
- **NON_BLOCKING cho phần LDM không phụ thuộc** · Chi tiết thể lệ điểm, mẫu chứng từ, chỉ số báo cáo và lựa chọn khóa SQL cụ thể. Các mục cũ giữ nguyên backlog.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp CDM cho Mission 05.
