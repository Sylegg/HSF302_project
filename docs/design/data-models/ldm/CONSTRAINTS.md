# Danh mục ràng buộc

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Quan hệ](RELATIONSHIPS.md) · [Từ điển](DATA_DICTIONARY.md)

| Mã | Loại và mức thực thi | Điều kiện | Căn cứ |
| --- | --- | --- | --- |
| K-01 | Khóa và FK | Mọi PK có giá trị và duy nhất. FK tham chiếu PK hoặc khóa ứng viên được nêu. FK tùy chọn chỉ được kiểm khi có giá trị. Với đường dẫn Match của Allocation, hai thuộc tính cùng hiện diện hoặc cùng trống. | Từ điển dữ liệu, R-13 |
| K-02 | Miền | Các miền lượng, tiền, thời gian và trạng thái hợp lệ theo ngữ cảnh; khoảng có đầu nhỏ hơn cuối, tiền không âm, lượng giao dịch dương. Nội dung hợp lệ của trạng thái và mục đích ghi ở từ điển. | C-03, C-05, C-08 |
| K-03 | Duy nhất có điều kiện | Điện thoại/email chuẩn hóa duy nhất khi đã khai báo. `phone_normalized` bắt buộc với Customer được phép đăng nhập bằng số điện thoại. Customer dùng điện thoại và mật khẩu để đăng nhập, email để xác minh và khôi phục. Walk-in không cần Account. | OQ-001, phê duyệt G1 |
| K-04 | Điều kiện và quyền | Staff đúng một Branch; Admin/Customer không gán staff_branch_id. Kiểm quyền mọi thao tác, Admin chọn chi nhánh khi vận hành. Account đã khóa bị từ chối cả qua phiên đang tồn tại. | C-01, R-01, OQ-001 |
| K-05 | Giao dịch và bảo mật | Mật khẩu và OTP dùng chứng cứ xác minh an toàn, không bản rõ. Khôi phục dùng email đã xác minh. Tiêu thụ OTP một lần có bảo vệ; giới hạn thử/gửi lại, kiểm hạn kể cả yêu cầu đồng thời. Không lưu bảng phiên riêng. | BR-036, OQ-001 |
| K-06 | Điều kiện và FK | Đúng một mục đích bằng các FK Booking, Maintenance hoặc cặp Match. Online hold là trạng thái Booking và có hạn; phân bổ hết hiệu lực giữ lịch sử. | C-02, R-12/13/14 |
| K-07 | Nhiều quan hệ | Mỗi sân còn hiệu lực phải cùng chi nhánh, loại và khoảng đã yêu cầu. Số sân giữ/xác nhận bằng requested_court_count. Kiểm Booking, trận, bảo trì và hold còn hạn từ cùng lịch. | C-03, BR-017/019/038/045 |
| K-08 | Giao dịch | Kiểm lịch hiệu lực và giữ đủ sân trong cùng giao dịch; xung đột thì rollback toàn bộ. Khi đổi, bảo đảm giữ được suất mới trước khi giải phóng cũ; thất bại giữ lịch cũ. | C-03, SD-02/06 |
| K-09 | Duy nhất và điều kiện | Mỗi buổi gốc duy nhất theo slot và khoảng gốc và có tối đa một Booking. Hủy/đổi giữ occurrence và ngày giờ gốc. Xác nhận lần nữa không tái sinh buổi đã hủy. | C-04, BR-033, SD-03 |
| K-10 | Miền và nhiều quan hệ | Kiểm biên 30 phút, tối thiểu 60 phút, giờ hoạt động không qua đêm; giá mỗi block đúng một mức hiệu lực. Chặn trùng nhóm/khung/hiệu lực và thay đổi giờ ảnh hưởng Booking xác nhận. | BR-002/004/016/037 |
| K-11 | Duy nhất và lịch sử | Bản snapshot ban đầu chỉ một dòng mỗi Booking/block. Phiên sau gắn đúng booking_history cùng Booking, duy nhất theo phiên và block. Tính từng block rồi giữ bản giá xác nhận. | C-13, BR-004/040 |
| K-12 | Điều kiện | Walk-in Booking giữ tên và điện thoại, FK Customer có thể trống. Account thao tác tách riêng; Order độc lập được phục vụ không buộc Booking hoặc Customer. Chỉ Account role Customer tham gia vai trò Customer. | C-01, BR-022/024 |
| K-13 | Khóa điều kiện | Order principal/ additional có FK Booking; standalone không có. Mỗi Booking được lưu qua luồng đặt có đúng một principal tại commit; thêm dịch vụ sau thu lập Order khác, giữ lịch sử số tiền đã chốt. | C-05, BR-007/040, SD-07 |
| K-14 | Điều kiện và nhiều quan hệ | Khoản sân truy Booking của Order và không dùng FK HLV/dịch vụ. Khoản HLV có đúng FK lượt thuê cùng Booking. Khoản thuê/bán có đúng FK chào dịch vụ của cùng chi nhánh. Staff xác nhận khả dụng trước thu, lượng trả không vượt lượng thuê. | C-05, BR-009/041 |
| K-15 | Giao dịch | Khoảng thuê nằm trong khoảng Booking cùng chi nhánh, đúng đơn vị tính giá; không chồng lượt HLV độc lập hiệu lực. Giữ chung sân/HLV trong cùng giao dịch hoặc rollback. | C-06, BR-028/042, SD-08 |
| K-16 | Duy nhất và giao dịch | Đối chiếu request/reference; dùng lại hoặc đối soát lần thử đang chờ, chỉ thử lại sau xác minh thất bại. Kiểm/ghi nhận một lần, chống callback lặp trong ranh giới logic. | BR-031/045, SD-04 |
| K-17 | Khóa và nhiều quan hệ | `order_collection` có tối đa một dòng mỗi Order và mỗi Financial Transaction. Chỉ tạo khi giao dịch là `receipt` đã xác minh, có `amount_observed` bằng `order.amount_due` và cùng đơn vị tiền, đúng Order và Order chưa có khoản thu hợp lệ. Cùng Order qua lần thử, ngữ cảnh nếu đã xác định và bản ghi thu. Khoản không khớp hoặc chưa xác minh giữ bằng chứng để đối soát, chưa ghi thu. Cách xử lý tiền dư vẫn theo OQ-012 / FIND-REQ-015. | BR-012, DEC-024, C-07, CDM-R-002, SD-04/10 |
| K-18 | Giao dịch | Callback và hết hạn cạnh tranh phải kiểm hiệu lực tại lúc ghi; hết hạn thì trả sân/HLV/voucher theo nghiệp vụ. Tiền muộn không tái xác nhận Booking. Giao dịch nội bộ kết thúc trước khi gọi/chờ cổng. | BR-045, SD-04 |
| K-19 | Điều kiện và giao dịch | Hoàn phải dẫn về khoản thu gốc, qua Admin duyệt và có chứng cứ trước khi ghi hoàn tất. Kiểm trần theo phần đủ điều kiện và số đã hoàn hoặc đang xử lý. Giữ số thu gốc; hoàn một phần không cho phép thu một phần. | C-08, BR-032/046, SD-10 |
| K-20 | Duy nhất và điều kiện | Cộng điểm đúng một lần theo Order đã thu và hoàn tất phục vụ, kể cả Order độc lập. Điều chỉnh nguồn hoàn đủ điều kiện và chống lặp. Với khoản hoàn, xác định Order qua khoản thu gốc. Chỉ ghi tác động khi Customer của Order nguồn khớp point_transaction.customer_account_id. Walk-in không có tài khoản không nhận điểm. | C-09, CDM-R-003, UC-R-001 |
| K-21 | Giao dịch | Trừ điểm và cấp voucher cùng một thao tác. Mỗi lần đổi truy tới đúng một giao dịch trừ điểm cùng Customer; điểm đã tiêu hoặc số dư thiếu khi hoàn còn mở. | BR-011/029/043, SD-09 |
| K-22 | Điều kiện và giao dịch | Giữ/dùng hiệu lực tối đa một voucher trên Order và một lượt trên voucher. Chỉ Order chính đủ điều kiện, số phải trả dương, chủ voucher khớp Customer Order. Chuyển dùng khi thu thành công, trả giữ khi lỗi/hết hạn. Chỉ khôi phục voucher còn hạn khi hoàn toàn bộ đủ điều kiện cho chính Order đã dùng voucher. | C-09, CDM-R-003, BR-030/035/044 |
| K-23 | Khóa và giao dịch | PK team_member bảo đảm một Account mỗi Tournament. Hai người khác nhau, role Customer, thuộc đúng một đội hợp lệ. Kiểm số đội và thành viên rồi xác nhận trong một giao dịch; thất bại rollback cả đội. | OQ-013, C-10, SD-11 |
| K-24 | FK và nhiều quan hệ | Match và Team trong match_team cùng Tournament. Sân phân cho Match thuộc Branch của Tournament. Không chồng lịch sân, đội hoặc người chơi. Chỉ trận thực có phân bổ. | C-11, CDM-R-004, SD-12 |
| K-25 | Duy nhất và giao dịch | Một bản kết quả hiện hành mỗi trận, đội thắng tham gia trận. Ghi kết quả và tiến vòng cùng giao dịch, giữ revision trước. Yêu cầu lặp không tiến vòng hai lần; từ chối sửa khi ghi đè trận đã đấu. | BR-026, SD-12 |
| K-26 | Điều kiện và FK | Đường tiến vòng có đúng một nguồn Match hoặc đội BYE; cùng Tournament với đích. Tối đa một nhánh đi từ trận nguồn, mỗi trận tối đa hai vị trí nhận, thứ tự tiến vòng không tạo vòng lặp. | C-11, CDM-R-004 |
| K-27 | Độc lập vòng đời | Giữ Booking, Allocation, Order và tiền độc lập. Trạng thái cuối Order khi hủy/no-show/không cung cấp dịch vụ chờ FIND-REQ-014. Không dùng trạng thái Booking thay cho khoản thu đã xác minh. | C-12, FIND-REQ-014 |
| K-28 | Dấu vết và công thức | Giữ lịch sử block/giá Booking, số lượng, đơn giá và tiền Order Item, bằng chứng thanh toán và nguồn điểm. Dữ liệu báo cáo, số dư và lịch khả dụng lấy từ dữ liệu gốc. | BR-004/040/043, SD-07/09 |
| K-29 | Quyền nghiệp vụ | Admin tạo giải và duyệt hoàn, Staff thao tác trong chi nhánh, Customer tạo đăng ký giải và thao tác dữ liệu thuộc quyền. Không dùng FK Account để suy ra quyền hợp lệ nếu role hoặc chi nhánh không phù hợp. | BR-001/013/032/047 |

## Ranh giới giao dịch cục bộ

| Thao tác | Đọc, kiểm và ghi cùng giao dịch | Ngoài giao dịch hoặc khi lỗi |
| --- | --- | --- |
| Giữ sân, HLV và buổi lặp | Kiểm lại quyền, khả dụng hiệu lực và nguồn buổi rồi ghi đủ tài nguyên cho một lượt. Giữ cũ khi đổi đến khi việc thay thành công. | Xung đột hoặc lỗi ghi rollback. Chờ xác nhận của khách ở ngoài giao dịch. |
| Thu và hết hạn | Tạo lần thử riêng. Khi nhận kết quả đã xác minh, cập nhật có điều kiện ghi nhận thu, Order, Booking và voucher. Hết hạn dùng cùng điều kiện cạnh tranh. | Gửi/chờ/vấn tin cổng thanh toán ngoài giao dịch. Tiền khác tham chiếu hoặc muộn ghi chứng cứ đối soát, không hồi sinh Booking. |
| Hoàn | Duyệt và lưu yêu cầu, sau đó ghi kết quả một lần dựa trên chứng cứ và kiểm trần. Giữ thu gốc. | Thực hiện/xác minh qua cổng ở ngoài giao dịch. Chưa rõ thì đối soát; rollback nội bộ không hoàn tác chuyển tiền ngoài. |
| Điểm và voucher | Kiểm nguồn, đủ thu/hoàn tất và chủ thể. Ghi đúng một lần; khi đổi trừ điểm và cấp voucher cùng nhau. Kiểm giữ/dùng trên từng voucher và Order. | Số dư thiếu hoặc chia hoàn chưa chốt chuyển bước xử lý phụ thuộc. |
| Giải đấu | Kiểm sức chứa và không trùng người cùng thao tác tạo đội. Xếp trận kiểm lịch chung và lưu phân bổ. Ghi kết quả, revision và tiến vòng cùng nhau. | Rollback khi có xung đột. Không sửa làm ghi đè trận sau đã đấu. |

Các điều kiện nhiều quan hệ, quyền và không chồng lịch cần bảo vệ qua nghiệp vụ hoặc transaction. Lựa chọn cơ chế khóa, chỉ mục và ràng buộc SQL để lại cho PDM.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp LDM Mission 06.
