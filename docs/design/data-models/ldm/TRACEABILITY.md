# Truy vết CDM và đối chiếu kịch bản

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[CDM baseline](../cdm/README.md) · `2e4151adc509ea12d4f240c068c9cf2db565f49a`

[Danh mục CDM](../cdm/ENTITY_CATALOG.md) · [Quan hệ CDM](../cdm/RELATIONSHIPS.md) · [Truy vết và kịch bản CDM](../cdm/TRACEABILITY.md) · [Từ điển LDM](DATA_DICTIONARY.md)

## Bằng chứng quyết định bổ sung

| Quyết định | Chủ thể, ngày và nguồn | Tác động | Đồng bộ ngược cần làm |
| --- | --- | --- | --- |
| OQ-001 · APPROVED cho phần định danh, đăng nhập, OTP và phiên | Human Project Owner · 2026-12-06 · Tin nhắn **MISSION 06 — GATE G1 APPROVAL**. | account_id là định danh. Điện thoại/email chuẩn hóa, duy nhất khi có. Customer đăng nhập điện thoại/mật khẩu. Email xác minh/khôi phục. OTP có hạn, giới hạn thử/gửi, dùng một lần, không bản rõ. Spring Security Session; khóa Account phải chặn cả phiên hiện có. Walk-in không cần Account. | Cập nhật hồ sơ OQ-001/DEC-013 và FR-AUTH-001, BR-036, AC-001/057, UC-001/003, AD-01/SD-01 khi được giao. Tham số cụ thể và xử lý Booking tương lai khi khóa còn mở. |
| OQ-013 · APPROVED cho phần định danh thành viên | Human Project Owner · 2026-12-06 · Tin nhắn **MISSION 06 — GATE G1 APPROVAL**. | Mọi người chơi có Account Customer. Một Account tối đa một đội mỗi Tournament; đội hợp lệ có hai Customer khác nhau. Không yêu cầu CCCD hay giấy tờ bổ sung. | Cập nhật OQ-013/DEC-025, FR-EVENT-001, BR-047, AC-023, UC-033, AD-11/SD-11 và mô tả MBR trong CDM khi được giao. Rút đội và định dạng điểm vẫn mở. |

## 30 khái niệm CDM

| CDM | LDM | Lý do ánh xạ |
| --- | --- | --- |
| ACC · Account | L-01 account, L-02 account_verification | Tách xác minh vì một Account có nhiều lần OTP; chưa có bảng phiên. |
| BRN · Branch | L-03 branch | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| CTY · Court Type | L-04 court_type | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| CRT · Court | L-05 court | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| HRS · Operating Hours | L-06 operating_hours | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| PRC · Pricing Rule | L-07 pricing_rule | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| ALL · Court Allocation | L-09 court_allocation | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| MNT · Maintenance | L-08 maintenance | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| BKG · Booking | L-10 booking, L-11 booking_history, L-12 booking_price_block | Giữ Booking hiện hành riêng với sự kiện đổi/hủy và giá theo block. |
| SER · Recurring Series | L-13 recurring_series | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| SLT · Recurring Slot | L-14 recurring_slot | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| OCC · Recurring Occurrence | L-15 recurring_occurrence | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| ORD · Order | L-16 order | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| ITM · Order Item | L-17 order_item | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| SVC · Service | L-18 service | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| OFR · Branch Service Offering | L-19 branch_service_offering | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| COA · Coach | L-20 coach, L-21 coach_availability | Các khoảng khả dụng có nhiều ngày/khung nên tách khỏi hồ sơ HLV. |
| CRS · Coach Reservation | L-22 coach_reservation | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| PAT · Payment Attempt | L-23 payment_attempt | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| FTX · Financial Transaction | L-24 financial_transaction, L-25 order_collection | Tách khoản tiền và quan hệ ghi nhận duy nhất cho Order. |
| PIN · Point Transaction | L-26 point_transaction | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| VOF · Voucher Offer | L-27 voucher_offer | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| VOU · Voucher | L-28 voucher | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| VUS · Voucher Usage | L-29 voucher_usage | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| EVT · Tournament | L-30 tournament | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| TEM · Team | L-31 team, L-34 match_team | Hồ sơ đội đồng thời giữ vòng đời đăng ký; match_team biểu diễn tham gia trận. |
| MBR · Team Member | L-32 team_member | Dùng PK theo giải và Customer để chặn trùng mà không lưu giấy tờ. |
| MAT · Match | L-33 match, L-34 match_team | Tách liên kết tham gia để giới hạn đội, giữ suất và kiểm đội thắng. |
| RES · Match Result Revision | L-35 match_result_revision | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |
| ADV · Match Progression | L-36 match_progression | Giữ khái niệm bằng một quan hệ tương ứng; thể hiện vai trò bằng FK/ràng buộc có điều kiện. |

## 59 quan hệ CDM

| CDM | Hai đầu và lực lượng CDM | Ánh xạ LDM | Điều kiện bảo toàn | Nguồn FR / BR |
| --- | --- | --- | --- | --- |
| R-01 | BRN (0..1) ↔ ACC (0..*) | account.staff_branch_id | Mỗi Staff thuộc đúng một Branch tại một thời điểm. Admin và Customer không tham gia quan hệ phân công Staff. | FR-AUTH-001, FR-BOOK-001 / BR-001 |
| R-02 | BRN (1) ↔ CRT (0..*) | court.branch_id | Court thuộc đúng địa điểm vật lý. | FR-BOOK-001, FR-BOOK-002, FR-COURT-001, FR-EVENT-001 / BR-005, BR-017 |
| R-03 | CTY (1) ↔ CRT (0..*) | court.court_type_id | Một Court thuộc đúng một loại. | FR-BOOK-001, FR-BOOK-002 / BR-005, BR-019 |
| R-04 | BRN (1) ↔ HRS (0..*) | operating_hours.branch_id | Mỗi khoảng mở thuộc một Branch. Kiểm giờ theo thứ và không qua đêm khi tiếp nhận Booking. | FR-BOOK-001, FR-BOOK-002, FR-BRANCH-001, FR-PRICE-001 / BR-002, BR-016, BR-037 |
| R-05 | BRN (1) ↔ PRC (0..*) | pricing_rule.branch_id | Phạm vi giá gồm chi nhánh, loại, nhóm ngày, khung giờ và hiệu lực. | FR-BOOK-001, FR-BRANCH-001, FR-PRICE-001 / BR-004, BR-037 |
| R-06 | CTY (1) ↔ PRC (0..*) | pricing_rule.court_type_id | Một quy tắc áp cho một loại. Các mức cùng áp dụng không chồng nhau. Thiếu giá block thì từ chối đặt. | FR-BOOK-001, FR-BRANCH-001, FR-PRICE-001 / BR-004, BR-037 |
| R-07 | BRN (1) ↔ BKG (0..*) | booking.branch_id | Mọi sân và HLV thuộc Booking phải khớp chi nhánh. | FR-BOOK-001, FR-BOOK-002, FR-COACH-001 / BR-005, BR-009, BR-019 |
| R-08 | CTY (1) ↔ BKG (0..*) | booking.court_type_id | Một buổi yêu cầu một loại, có thể nhiều sân. | FR-BOOK-001, FR-BOOK-002 / BR-005, BR-019 |
| R-09 | ACC (0..1) ↔ BKG (0..*) | booking.customer_account_id | Nếu liên kết thì vai trò là Customer. Walk-in không cần Account và ghi tên, điện thoại theo BR-022. | FR-AUTH-001, FR-BOOK-001, FR-ORDER-001 / BR-022, BR-024 |
| R-10 | ACC (0..1) ↔ BKG (0..*) | booking.created_by_account_id | Phân biệt người mở lượt với khách được phục vụ. Tác nhân nội bộ có thể ghi nguồn hệ thống cho lượt sinh/điều phối tự động, vẫn giữ dấu vết của yêu cầu. | FR-AUTH-001, FR-BOOK-001, FR-REC-001 / BR-001, BR-022, BR-033 |
| R-11 | CRT (1) ↔ ALL (0..*) | court_allocation.court_id | Mỗi phân bổ cho một sân. Lịch hiệu lực gồm online hold còn hạn, Booking và các lịch chiếm sân khác. | FR-BOOK-001, FR-COURT-001, FR-EVENT-001, FR-PAY-001, FR-VOUCHER-001 / BR-017, BR-038, BR-045 |
| R-12 | BKG (0..1) ↔ ALL (0..*) | court_allocation.booking_id | Một Allocation chỉ thuộc Booking nếu mục đích là Booking. Khi giữ/xác nhận phải có đủ phân bổ hiệu lực cho số sân đã yêu cầu, cùng loại, chi nhánh và khoảng. Giữ lịch sử hết hạn/thay sân. | FR-BOOK-001, FR-BOOK-002, FR-COURT-001, FR-EVENT-001, FR-PAY-001, FR-VOUCHER-001 / BR-005, BR-017, BR-019, BR-038, BR-045 |
| R-13 | MAT (0..1) ↔ ALL (0..*) | court_allocation.(match_tournament_id,match_no) | Sân phân cho trận thực phải cùng Branch với Tournament của trận. Lưu lịch sử xếp lại. BYE không tạo phân bổ. | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 / BR-003, BR-017, BR-026 |
| R-14 | MNT (0..1) ↔ ALL (0..*) | court_allocation.maintenance_id | Phân bổ bảo trì có căn cứ Maintenance. Một yêu cầu lịch chỉ chiếm sân khi phân bổ hiệu lực hợp lệ. | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 / BR-003, BR-017 |
| R-15 | SER (1) ↔ SLT (1..*) | recurring_slot.series_id | Chuỗi có ít nhất một cặp thứ/khoảng; nhiều slot có thể cùng thứ. Không suy ra quy tắc từ các Booking đã sinh. | FR-REC-001 / BR-006, BR-033 |
| R-16 | SLT (1) ↔ OCC (0..*) | recurring_occurrence.slot_id | Buổi gốc gắn slot tạo ra nó. Giữ thông tin gốc qua việc đổi lịch, không thay bằng ngày giờ đã đổi. | FR-REC-001 / BR-006, BR-033, BR-034 |
| R-17 | OCC (0..1) ↔ BKG (0..1) | booking.occurrence_id | Booking đơn không có Occurrence. Mỗi buổi gốc đã xác nhận sinh tối đa một Booking. Buổi đã hủy vẫn có dấu vết để không sinh lại. | FR-BOOK-001, FR-REC-001 / BR-018, BR-033, BR-034 |
| R-18 | BRN (1) ↔ SER (0..*) | recurring_series.branch_id | Căn cứ chọn buổi và lịch. Booking sinh ra cùng chi nhánh. | FR-BOOK-001, FR-REC-001 / BR-006, BR-019 |
| R-19 | CTY (1) ↔ SER (0..*) | recurring_series.court_type_id | Mẫu sử dụng loại sân được yêu cầu khi tạo chuỗi. Số sân được ghi ở yêu cầu. | FR-BOOK-001, FR-BOOK-002, FR-REC-001 / BR-005, BR-006, BR-019 |
| R-20 | ACC (0..1) ↔ SER (0..*) | recurring_series.requested_by_account_id | Liên kết Account đứng tên nếu có, tách với người thực hiện thao tác khi hỗ trợ. Kiểm xác thực và quyền theo SD-03. Nguồn yêu cầu và chủ thể buổi đã sinh vẫn truy được qua chuỗi và Booking. | FR-AUTH-001, FR-BOOK-001, FR-ORDER-001, FR-REC-001 / BR-001, BR-006, BR-024 |
| R-21 | BKG (0..1) ↔ ORD (1) | order.booking_id + principal | Booking đã ghi theo luồng nghiệp vụ có đúng một Order chính. Order chính phải liên kết Booking; Order bổ sung hoặc độc lập không tham gia cạnh này. | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 / BR-007, BR-040 |
| R-22 | BKG (0..1) ↔ ORD (0..*) | order.booking_id + additional | Order bổ sung gắn đúng một Booking. Ba trường hợp chính, bổ sung, độc lập loại trừ nhau. Order độc lập không có Booking ở cả hai cạnh. | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 / BR-007, BR-040 |
| R-23 | BRN (1) ↔ ORD (0..*) | order.branch_id | Order độc lập tại sân vẫn có địa điểm. Order gắn Booking dùng chi nhánh của Booking. | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 / BR-001, BR-007, BR-040 |
| R-24 | ACC (0..1) ↔ ORD (0..*) | order.customer_account_id | Chỉ liên kết Account Customer nếu xác định có tài khoản. Giao dịch walk-in giữ ngữ cảnh khách đã thu nhận, lấy từ Booking nếu có. Bán độc lập không mặc định tạo Account. | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-LOYALTY-001, FR-ORDER-001 / BR-007, BR-010, BR-022, BR-024 |
| R-25 | ACC (0..1) ↔ ORD (0..*) | order.created_by_account_id | Ghi Account thao tác khi có; nguồn tự sinh có dấu vết của Booking/chuỗi. Người thao tác và Customer không cùng một vai trò nghiệp vụ. | FR-AUTH-001, FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 / BR-001, BR-007, BR-022, BR-040 |
| R-26 | ORD (1) ↔ ITM (0..*) | order_item.order_id | Order đang lập có thể chưa có dòng. Trước khi xác lập khoản phải thu cần có khoản áp dụng hợp lệ. Giữ lượng, đơn giá, thành tiền lịch sử. | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001, FR-SERVICE-001 / BR-007, BR-040, BR-041 |
| R-27 | BRN (1) ↔ OFR (0..*) | branch_service_offering.branch_id | Cấu hình tại địa điểm; khả dụng do Staff xác nhận trước thu. | FR-SERVICE-001 / BR-008, BR-041 |
| R-28 | SVC (1) ↔ OFR (0..*) | branch_service_offering.service_id | Cùng dịch vụ có thể có giá/trạng thái theo chi nhánh. Không biểu diễn tồn kho. | FR-SERVICE-001 / BR-008, BR-041 |
| R-29 | OFR (0..1) ↔ ITM (0..*) | order_item.branch_service_offering_id | Khoản dịch vụ vợt/nước liên kết chào dịch vụ phù hợp. Phí sân/HLV không phụ thuộc chào vợt/nước. Sửa danh mục không sửa tiền lịch sử. | FR-ORDER-001, FR-REC-001, FR-SERVICE-001 / BR-008, BR-040, BR-041 |
| R-30 | BRN (1) ↔ COA (0..*) | coach.branch_id | Một Coach thuộc một Branch; không suy ra Account của Coach. | FR-COACH-001 / BR-009, BR-028 |
| R-31 | COA (1) ↔ CRS (0..*) | coach_reservation.coach_id | Kiểm không chồng lượt thuê độc lập còn hiệu lực của cùng HLV. | FR-BOOK-001, FR-COACH-001 / BR-009, BR-028, BR-042 |
| R-32 | BKG (1) ↔ CRS (0..*) | coach_reservation.booking_id | Lượt thuê nằm trong khoảng Booking và cùng chi nhánh. Nếu đặt cùng sân, chỉ xác nhận khi đủ cả hai. | FR-BOOK-001, FR-COACH-001 / BR-009, BR-028, BR-042 |
| R-33 | CRS (0..1) ↔ ITM (0..*) | order_item.coach_reservation_id | Khoản phí thuê xác định lượt thuê tương ứng. Các khoản của lượt thuê có thể từ Order chính hoặc bổ sung hợp lệ. Giữ lịch sử khoản và giá. | FR-BOOK-001, FR-COACH-001, FR-ORDER-001, FR-REC-001 / BR-007, BR-009, BR-040 |
| R-34 | ORD (1) ↔ PAT (0..*) | payment_attempt.order_id | Giữ nhiều lần thất bại. Lần chờ/chưa rõ phải dùng lại hoặc đối soát; chỉ thử lại sau thất bại được xác minh. | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 / BR-012, BR-031, BR-045 |
| R-35 | PAT (0..1) ↔ FTX (0..*) | financial_transaction.payment_attempt_id | Liên kết nếu đối chiếu được. Khoản thực nhận đến muộn hoặc khác tham chiếu vẫn giữ chứng cứ. Kết quả lặp không sinh khoản tiền mới. | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 / BR-012, BR-031, BR-045 |
| R-36 | ORD (0..1) ↔ FTX (0..*) | financial_transaction.context_order_id | Khoản đang đối soát có thể chưa xác định Order. Biết Order liên quan vẫn chưa đồng nghĩa ghi khoản thu hợp lệ. | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 / BR-012, BR-031, BR-045 |
| R-37 | ORD (0..1) ↔ FTX (0..1) | order_collection.order_id + financial_transaction_id | Order chỉ có tối đa một khoản thu xác minh đủ tiền và hợp lệ. Khoản dư/đến muộn có chứng cứ vẫn có thể chưa ghi cho Order. Khi ghi nhận, Order ở R-36 và Order của Payment Attempt theo R-35/R-34 nếu có phải cùng Order ở R-37. Lệch tham chiếu hoặc chưa xác minh thì giữ chứng cứ để đối soát, chưa ghi thu hợp lệ. | FR-BOOK-001, FR-PAY-001, FR-VOUCHER-001 / BR-012, BR-031, BR-045 |
| R-38 | FTX (0..1) ↔ FTX (0..*) | financial_transaction.original_collection_id | Chiều trái là giao dịch thu gốc. Khoản hoàn hợp lệ có đúng một gốc, chỉ ghi thành công khi có bằng chứng, không vượt số đủ điều kiện và không sửa khoản thu gốc. | FR-BOOK-001, FR-PAY-002, FR-VOUCHER-001 / BR-032, BR-044, BR-046 |
| R-39 | ACC (1) ↔ PIN (0..*) | point_transaction.customer_account_id | Chỉ Customer có tài khoản. Cộng khi Order đã thu và hoàn thành phục vụ, gồm Order độc lập đủ điều kiện. | FR-LOYALTY-001, FR-PAY-002 / BR-010, BR-043 |
| R-40 | ORD (0..1) ↔ PIN (0..*) | point_transaction.source_order_id | Giao dịch cộng điểm phải có đúng một nguồn Order đủ thu và phục vụ xong; điều chỉnh theo hoàn truy về Order nếu biết. Customer của Order nguồn phải khớp chủ thể Point Transaction. Trừ điểm đổi voucher dùng nguồn đổi. | FR-LOYALTY-001, FR-PAY-002, FR-VOUCHER-001 / BR-010, BR-011, BR-043 |
| R-41 | FTX (0..1) ↔ PIN (0..*) | point_transaction.source_refund_id | Giao dịch điểm do hoàn có đúng giao dịch hoàn nguồn và được chống lặp. Xử lý điểm đã tiêu chờ OQ-010. | FR-LOYALTY-001, FR-PAY-002 / BR-032, BR-043 |
| R-42 | VOF (1) ↔ VOU (0..*) | voucher.voucher_offer_id | Voucher cấp có một nguồn ưu đãi và giữ điều kiện áp dụng lúc cấp. | FR-ORDER-001, FR-VOUCHER-001 / BR-011, BR-029, BR-035 |
| R-43 | ACC (1) ↔ VOU (0..*) | voucher.customer_account_id | Một chủ thể, cấm chuyển nhượng, nhất quán chủ thể giao dịch đổi. | FR-ORDER-001, FR-VOUCHER-001 / BR-011, BR-029, BR-035 |
| R-44 | PIN (1) ↔ VOU (0..1) | voucher.redemption_point_transaction_id | Voucher đã phát hành có một khoản trừ điểm đổi tương ứng. Chỉ giao dịch điểm loại đổi tham gia và không trừ lặp. | FR-VOUCHER-001 / BR-011, BR-029 |
| R-45 | VOU (1) ↔ VUS (0..*) | voucher_usage.voucher_id | Một voucher có thể có nhiều lượt lịch sử đã giải phóng hoặc khôi phục. Không có hai lượt giữ/dùng còn hiệu lực đồng thời. | FR-ORDER-001, FR-PAY-002, FR-VOUCHER-001 / BR-030, BR-035, BR-044 |
| R-46 | ORD (1) ↔ VUS (0..*) | voucher_usage.order_id | Chỉ Order chính có phí sân, đủ điều kiện và số phải thu dương. Customer của Order phải khớp Customer sở hữu voucher. Tối đa một voucher hiệu lực trên Order; lịch sử có thể có nhiều lượt. | FR-ORDER-001, FR-VOUCHER-001 / BR-030, BR-035 |
| R-47 | FTX (0..1) ↔ VUS (0..*) | voucher_usage.restored_from_refund_id | Nếu khôi phục do hoàn, phải có giao dịch hoàn đủ đủ điều kiện và voucher còn hạn. Chỉ liên kết khi áp dụng chính sách đã duyệt. Không tự trả lại điểm đổi. | FR-PAY-002, FR-VOUCHER-001 / BR-032, BR-044 |
| R-48 | BRN (1) ↔ EVT (0..*) | tournament.branch_id | Mỗi giải một chi nhánh, không giải liên chi nhánh. | FR-EVENT-001 / BR-013, BR-027 |
| R-49 | ACC (1) ↔ EVT (0..*) | tournament.created_by_account_id | Account tạo giải là Admin. Staff vận hành trong Branch được gán, không nhầm với quyền tạo. | FR-AUTH-001, FR-BOOK-001, FR-EVENT-001 / BR-001, BR-013 |
| R-50 | EVT (1) ↔ TEM (0..*) | team.tournament_id | Mỗi đội đăng ký một giải. Số đội xác nhận không vượt giới hạn cấu hình. | FR-EVENT-001 / BR-027, BR-047 |
| R-51 | ACC (1) ↔ TEM (0..*) | team.submitted_by_account_id | Người nộp là Customer. Không suy diễn mỗi thành viên phải có Account hoặc người nộp bắt buộc thi đấu. | FR-EVENT-001 / BR-013, BR-047 |
| R-52 | TEM (1) ↔ MBR (0..2) | team_member.(tournament_id,team_no) | Khi đăng ký hợp lệ/xác nhận có đúng hai người. Một người chỉ có một đội trong cùng giải; định danh người chơi chờ OQ-013. | FR-EVENT-001 / BR-047 |
| R-53 | EVT (1) ↔ MAT (0..*) | match.tournament_id | Trận thực, ở đúng chi nhánh giải. Nhánh BYE không chiếm sân. | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 / BR-003, BR-017, BR-026 |
| R-54 | MAT (0..*) ↔ TEM (0..2) | match_team.(tournament_id,match_no,team_no) | Một trận chưa đủ đội có thể trống suất; trận thực sẵn sàng thi đấu có đúng hai đội khác nhau của cùng giải. Kiểm trùng giờ sân, đội và người. | FR-BOOK-001, FR-COURT-001, FR-EVENT-001 / BR-017, BR-026, BR-047 |
| R-55 | MAT (1) ↔ RES (0..*) | match_result_revision.(tournament_id,match_no) | Mỗi bản kết quả ghi cho một trận, một kết quả hiện hành khi có. Lưu bằng chứng sửa và chặn ghi đè trận sau đã đấu. | FR-EVENT-001 / BR-026 |
| R-56 | TEM (1) ↔ RES (0..*) | match_result_revision.(tournament_id,winner_team_no) | Đội thắng phải là đội tham gia trận và thuộc cùng giải. | FR-EVENT-001 / BR-026 |
| R-57 | MAT (0..1) ↔ ADV (0..1) | match_progression.(tournament_id,source_match_no) | Nếu tiến từ trận thì phải có đúng một trận nguồn. Nếu tiến do BYE thì không có trận nguồn. Một trận có tối đa một đường tiến cho đội thắng. Trận nguồn và trận đích cùng Tournament. | FR-EVENT-001 / BR-026 |
| R-58 | TEM (0..1) ↔ ADV (0..*) | match_progression.(tournament_id,bye_team_no) | Nếu đường đi là BYE thì có đúng một đội nguồn, cùng giải. Nguồn BYE và nguồn trận loại trừ nhau. | FR-EVENT-001 / BR-026 |
| R-59 | MAT (1) ↔ ADV (0..2) | match_progression.(tournament_id,target_match_no) | Mỗi đường có đúng trận đích. Một trận nhận tối đa hai suất, mỗi suất riêng. Trận đích cùng Tournament với trận nguồn nếu có. Đích sau nguồn, không vòng lặp, không sửa làm ghi đè trận sau đã đấu. | FR-EVENT-001 / BR-026 |

## 20 kịch bản nghiệp vụ

| # | Kịch bản | Quan hệ LDM | Ràng buộc CDM | Kết quả đối chiếu |
| --- | --- | --- | --- | --- |
| 01 | Customer đặt nhiều sân | account, account_verification, court_type, court, court_allocation, booking, booking_history, booking_price_block, order | R-07, R-08, R-09, R-11, R-12, R-21 | Bao phủ mô hình. Kiểm cùng loại/chi nhánh/khoảng, số phân bổ hiệu lực bằng số sân yêu cầu, một Order chính. Không ghi lẻ. |
| 02 | Staff ghi walk-in không tài khoản | account, account_verification, branch, booking, booking_history, booking_price_block, order | R-01, R-09, R-10, R-21, R-23, R-24, R-25 | Bao phủ mô hình. Tên và điện thoại ở ngữ cảnh walk-in. Account của Staff là người thao tác. Quan hệ Customer của Booking và Order có thể trống. |
| 03 | Tranh một sân còn lại | court, court_allocation, booking, booking_history, booking_price_block | R-11, R-12 | Bao phủ mô hình. Dùng một lịch hiệu lực, kiểm và ghi trong cùng thao tác được bảo vệ. Chỉ một yêu cầu có thể giữ, yêu cầu thất bại không ghi lẻ. |
| 04 | Giữ online hết hạn | court_allocation, booking, booking_history, booking_price_block, order, voucher_usage | R-11, R-12, R-21, R-45, R-46 | Bao phủ mô hình. Giữ lịch sử phân bổ và mốc hết hạn, loại giữ hết hiệu lực khỏi lịch chiếm sân. Trả voucher nếu áp dụng, không xóa chứng cứ. |
| 05 | Tiền đến sau hết giữ | court_allocation, booking, booking_history, booking_price_block, order, payment_attempt, financial_transaction, order_collection | R-12, R-34, R-35, R-36, R-37 | Giữ chứng cứ và không tự xác nhận lại Booking. OQ-012 còn mở về xử lý tiền đến muộn. |
| 06 | Khoản thu khác sau khi Order đã thu | order, payment_attempt, financial_transaction, order_collection | R-34, R-35, R-36, R-37 | Ràng buộc cùng Order và khóa order_collection ngăn ghi lần hai. Xử lý khoản dư vẫn mở. |
| 07 | Chuỗi sinh nhiều buổi | booking, booking_history, booking_price_block, recurring_series, recurring_slot, recurring_occurrence, order | R-15, R-16, R-17, R-18, R-19, R-21 | Bao phủ mô hình. Mẫu nhiều thứ/khung còn tồn tại. Mỗi buổi gốc đã sinh có Booking và Order riêng, giá theo ngày giờ thực. |
| 08 | Buổi lặp đã hủy không sinh lại | booking, booking_history, booking_price_block, recurring_slot, recurring_occurrence | R-16, R-17 | Bao phủ mô hình. Giữ buổi gốc và lịch sử hủy, kiểm định danh gốc khi xử lý lại. Đổi ngày giờ không thay định danh. |
| 09 | Booking đã thu thêm dịch vụ | booking, booking_history, booking_price_block, order, order_item, branch_service_offering, financial_transaction, order_collection | R-21, R-22, R-26, R-29, R-37 | Bao phủ mô hình. Giữ Order sân 300.000 VND, đơn giá và khoản thu gốc. Tạo Order khác 90.000 VND cho vợt 60.000 và nước 30.000. |
| 10 | Order dịch vụ độc lập đủ điều kiện điểm | account, account_verification, order, order_item, financial_transaction, order_collection, point_transaction | R-23, R-24, R-26, R-37, R-39, R-40 | Bao phủ mô hình. Order không có Booking vẫn có thể đủ điều kiện khi Customer có tài khoản, đã thu và hoàn tất phục vụ. Chỉ cộng một lần sau khi kiểm nguồn và cùng Customer. UC-R-001 vẫn mở. |
| 11 | Booking có thuê HLV | court_allocation, booking, booking_history, booking_price_block, order_item, coach, coach_availability, coach_reservation | R-12, R-30, R-31, R-32, R-33 | Bao phủ mô hình. HLV đúng chi nhánh, khoảng thuê nằm trong buổi, phí có lịch sử. Đặt chung kiểm giữ đủ sân và HLV hoặc rollback. |
| 12 | Booking đã thu hủy hoặc đổi | court_allocation, booking, booking_history, booking_price_block, order, financial_transaction, order_collection | R-12, R-21, R-37, R-38 | Giữ lịch sử và suất cũ cho tới khi giữ được suất mới. Nhánh đổi khác giá trong cửa sổ không hoàn còn mở. |
| 13 | Hoàn tiền ảnh hưởng điểm | account, account_verification, order, financial_transaction, order_collection, point_transaction | R-37, R-38, R-39, R-40, R-41 | Hoàn phải có nguồn và điều chỉnh một lần. Điểm đã tiêu hoặc số dư thiếu còn mở. |
| 14 | Giải phóng hoặc khôi phục voucher | order, financial_transaction, order_collection, point_transaction, voucher, voucher_usage | R-44, R-45, R-46, R-47 | Giữ/dùng/trả/khôi phục có lịch sử. Voucher tại sân và hoàn một phần còn mở. |
| 15 | Giải hoặc bảo trì trùng lịch Booking | court, maintenance, court_allocation, booking, booking_history, booking_price_block, match, match_team | R-11, R-12, R-13, R-14 | Bao phủ mô hình. Dùng cùng lịch sân hiệu lực và kiểm xung đột toàn khoảng. Sân của trận cùng Branch với Tournament. Mỗi Allocation một mục đích, không ghi đè phân bổ hiệu lực. |
| 16 | Người chơi tham gia hai đội trong cùng giải | tournament, team, team_member, match_team | R-50, R-52 | PK (tournament_id, customer_account_id) cùng FK đội theo giải chặn tham gia hai đội. Phê duyệt G1 đã chốt định danh bằng Account. |
| 17 | Đội thắng tiến vòng | team, match, match_team, match_result_revision, match_progression | R-54, R-55, R-56, R-57, R-58, R-59 | Bao phủ mô hình. Ghi kết quả và đường đi một lần cho cùng trận. Trận nguồn và đích cùng Tournament. BYE đưa đội vào trận đích, không tạo trận hoặc chiếm sân chỉ cho BYE; không ghi đè trận đã đấu. |
| 18 | Staff thao tác ngoài chi nhánh | account, account_verification, branch, booking, booking_history, booking_price_block, order, tournament | R-01, R-07, R-10, R-23, R-25, R-48, R-49 | Bao phủ mô hình. Kiểm Branch được giao với chi nhánh đối tượng trước khi thay đổi. Admin thao tác với ngữ cảnh chi nhánh và quyền toàn hệ thống. |
| 19 | Đổi biểu giá sau khi đặt xác nhận | pricing_rule, booking, booking_history, booking_price_block, order, order_item | R-05, R-06, R-07, R-21, R-26 | Bao phủ mô hình. Áp giá hiệu lực mới cho yêu cầu mới. Giá nghiệp vụ đã xác nhận và số tiền/đơn giá lịch sử vẫn giữ nguyên. |
| 20 | Order sau hủy hoặc no-show | court_allocation, booking, booking_history, booking_price_block, order, financial_transaction, order_collection | R-12, R-21, R-22, R-37, R-38 | Giữ trạng thái từng đối tượng và bằng chứng. Trạng thái cuối Order vẫn chờ FIND-REQ-014. |

## Backlog và điều kiện cho PDM

- **BLOCKING cho toàn bộ LDM/PDM** · Chưa thấy blocker toàn cục. Hai quyết định về định danh tài khoản và thành viên giải đã đủ để định nghĩa các khóa logic liên quan. G4/G5 của LDM vẫn cần qua đúng thứ tự khi được giao.
- **BLOCKING cho phần PDM hoặc triển khai phụ thuộc** · Kết thúc Order, xử lý tiền dư/muộn, điểm đã tiêu, chia hoàn một phần và voucher tại sân vẫn theo OQ-010/011/012 và FIND-REQ-014/015. Không giả định đường ghi trạng thái hoặc bút toán cho các nhánh đó. Phạm vi và tính duy nhất của tham chiếu từ nhà cung cấp phải đối chiếu hợp đồng thực tế trước khi chốt ràng buộc vật lý cho tham chiếu ngoài.
- **Cần chốt trước phần triển khai tương ứng** · Tham số OTP, cơ chế chặn phiên khi khóa và điều kiện Booking tương lai, mốc rút đội và thể lệ điểm. Cấu trúc logic giữ sẵn dữ liệu; các OQ còn mở.
- **NON_BLOCKING** · Định dạng chứng từ, bố cục báo cáo và lựa chọn triển khai các kiểm tra vật lý theo pha. UC-R-001, UC-R-002 và FIND-REQ-017 giữ trạng thái hiện có; model giữ đủ nguồn điểm Order độc lập và lịch phân bổ hiệu lực.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
