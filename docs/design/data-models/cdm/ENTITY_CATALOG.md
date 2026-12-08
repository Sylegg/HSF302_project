# Danh mục thực thể khái niệm

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Quan hệ](RELATIONSHIPS.md) · [Truy vết nguồn](TRACEABILITY.md)

Cột loại áp dụng ở cấp nghiệp vụ. Truy vết FR, BR, UC, AD và SD theo mã thực thể nằm trong ma trận.

## Tài khoản và quyền

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| ACC | Account | Độc lập | Danh tính đăng nhập, vai trò, trạng thái và kết quả xác minh email. Dùng để xác định chủ thể hoặc người thao tác, và kiểm quyền chi nhánh. | Vai trò, trạng thái, liên hệ, dấu vết xác minh và phân công hiện tại; chi tiết chứng thực chờ OQ-001. | R-01, R-09, R-10, R-20, R-24, R-25, R-39, R-43, R-49, R-51 |

## Sân, giờ và giá

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| BRN | Branch | Độc lập | Đơn vị địa điểm. Là căn cứ quyền, lịch, giá, danh mục dịch vụ và giải. | Thông tin nhận diện chi nhánh và tình trạng hoạt động. | R-01, R-02, R-04, R-05, R-07, R-18, R-23, R-27, R-30, R-48 |
| CTY | Court Type | Độc lập | Loại sân được khách chọn và dùng để định giá, tìm sân phù hợp. | Tên loại và đặc điểm cần nhận biết. | R-03, R-06, R-08, R-19 |
| CRT | Court | Phụ thuộc | Sân vật lý có thể phân lịch. Cần phân biệt từng sân cùng loại để chống trùng và điều phối. | Mã sân nghiệp vụ, tình trạng khả dụng. | R-02, R-03, R-11 |
| HRS | Operating Hours | Phụ thuộc | Thông tin lịch mở của Branch để kiểm khoảng chơi và thay đổi ảnh hưởng Booking. | Thứ, khoảng mở được duyệt, hiệu lực nghiệp vụ khi cần lưu lịch sử. | R-04 |
| PRC | Pricing Rule | Liên kết | Giá áp theo chi nhánh, loại sân, nhóm ngày và khung giờ. Giúp kiểm trùng và tính từng block. | Nhóm ngày, khoảng tính giá, thời gian áp dụng và mức giá. | R-05, R-06 |
| ALL | Court Allocation | Liên kết | Dấu vết một khoảng sử dụng hoặc giữ một sân. Là nguồn lịch chung cho đặt sân, trận và bảo trì. | Khoảng sử dụng, tình trạng, thời hạn giữ áp dụng, thông tin thay thế hoặc giải phóng. | R-11, R-12, R-13, R-14 |
| MNT | Maintenance | Độc lập | Nghiệp vụ giữ khoảng bảo trì có lý do riêng, tham gia cùng lịch phân sân. | Nội dung, khoảng cần bảo trì và trạng thái nghiệp vụ. | R-14 |

## Booking và chuỗi

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| BKG | Booking | Độc lập | Một lượt chơi. Giữ nhu cầu, phân bổ, khách phục vụ và dấu vết hủy/đổi độc lập với thanh toán. | Chi nhánh, loại, số sân, khoảng, giá xác nhận, trạng thái và mốc thao tác, liên hệ walk-in khi áp dụng. | R-07, R-08, R-09, R-10, R-12, R-17, R-21, R-22, R-32 |
| SER | Recurring Series | Độc lập | Yêu cầu lặp tuần và kỳ áp dụng; tồn tại trước khi tạo đủ các Booking. | Kỳ lặp, chủ thể yêu cầu và bối cảnh chi nhánh, loại sân, số lượng của yêu cầu. | R-15, R-18, R-19, R-20 |
| SLT | Recurring Slot | Phụ thuộc | Một cặp thứ và khoảng giờ của mẫu lặp. Nhiều slot cho phép nhiều thứ và nhiều khoảng trong cùng ngày. | Thứ, khoảng bắt đầu/kết thúc và căn cứ chọn buổi. | R-15, R-16 |
| OCC | Recurring Occurrence | Phụ thuộc | Buổi gốc nghiệp vụ theo lịch đã chọn. Giữ định danh gốc qua việc hủy/đổi và chống sinh lại. | Ngày và khoảng gốc, tình trạng sinh/hủy hoặc lựa chọn đã được ghi khi xác nhận. | R-16, R-17 |

## Order và dịch vụ

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| ORD | Order | Độc lập | Yêu cầu thu cho một giao dịch, có thể là Order chính, bổ sung hoặc bán độc lập. Trạng thái tiền và phục vụ riêng với Booking. | Số phải thu, tổng đã chốt, trạng thái, mốc phục vụ và người sử dụng dịch vụ nếu xác định được. | R-21, R-22, R-23, R-24, R-25, R-26, R-34, R-36, R-37, R-40, R-46 |
| ITM | Order Item | Phụ thuộc | Một khoản phí sân hoặc mua, thuê dịch vụ hoặc HLV. Giữ căn cứ tính giá và phục vụ theo từng khoản. | Số lượng, đơn giá, thành tiền và kết quả giao/trả hay hoàn tất khi áp dụng. | R-26, R-29, R-33 |
| SVC | Service | Độc lập | Danh mục dịch vụ thuê/bán. Không lưu quản lý nhập xuất hoặc tồn kho. | Tên, loại phục vụ và đơn vị tính nghiệp vụ. | R-28 |
| OFR | Branch Service Offering | Liên kết | Cho phép cấu hình một dịch vụ tại từng chi nhánh với giá và tình trạng riêng. | Giá theo phạm vi áp dụng, trạng thái khả dụng và căn cứ xác nhận đặt dịch vụ. | R-27, R-28, R-29 |

## HLV

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| COA | Coach | Độc lập | HLV thuộc chi nhánh, có hồ sơ, giá và lịch khả dụng. Đây là đối tượng cung cấp dịch vụ. | Thông tin hồ sơ, khả dụng và căn cứ giá theo giờ. HLV không có role đăng nhập riêng. | R-30, R-31 |
| CRS | Coach Reservation | Liên kết | Lượt thuê gắn lịch Booking và HLV; cần phối hợp giữ cùng sân hoặc kiểm riêng với Booking hiện có. | Khoảng thuê, trạng thái, giá theo giờ và số tiền đã chốt. | R-31, R-32, R-33 |

## Thu, hoàn và đối soát

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| PAT | Payment Attempt | Phụ thuộc | Lần yêu cầu ghi thu của Order. Bảo toàn lần lỗi, còn chờ hoặc phát sinh kết quả muộn. | Phương thức, tham chiếu, số phải thu, kết quả hiện tại và dấu vết xác minh. | R-34, R-35 |
| FTX | Financial Transaction | Độc lập | Hồ sơ chứng cứ cho khoản tiền nhận, khoản hoàn hoặc ngoại lệ. Phân biệt đã nhận thực tế với phân bổ hợp lệ vào Order. | Số tiền, loại giao dịch, bằng chứng/nguồn, tình trạng ghi nhận và kết quả đối soát. Hồ sơ chưa xác minh không tự khẳng định có tiền. | R-35, R-36, R-37, R-38, R-41, R-47 |

## Điểm và voucher

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| PIN | Point Transaction | Phụ thuộc | Lịch sử cộng, trừ và điều chỉnh theo nguồn nghiệp vụ. Có thể giải thích số dư mà không cần thực thể số dư riêng. | Tác động điểm, nguồn Order/hoàn/đổi và thời điểm ghi, dấu vết chống ghi lặp. | R-39, R-40, R-41, R-44 |
| VOF | Voucher Offer | Độc lập | Chính sách đổi điểm cấu hình được, làm căn cứ phát hành voucher. | Giá trị giảm cố định, ngưỡng điểm, mức đơn tối thiểu và điều kiện hiệu lực. | R-42 |
| VOU | Voucher | Phụ thuộc | Quyền giảm giá cấp cho Customer đã đổi. Giữ thời hạn, chủ thể và điều kiện đã áp dụng. | Chủ thể, giá trị, hạn và căn cứ phát hành; không chuyển nhượng. | R-42, R-43, R-44, R-45 |
| VUS | Voucher Usage | Liên kết | Lịch sử giữ hoặc dùng voucher cho một Order, kể cả trả giữ hoặc phục hồi khi đủ điều kiện. | Trạng thái, mốc giữ/dùng/trả/khôi phục và căn cứ hoàn nếu có. | R-45, R-46, R-47 |

## Giải đấu

| Mã | Thực thể | Loại | Trách nhiệm và lý do tồn tại | Thông tin thiết yếu | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| EVT | Tournament | Độc lập | Giải một chi nhánh, thời gian đăng ký, sức chứa và thể thức. Admin tạo, Staff vận hành trong phạm vi. | Cửa sổ đăng ký, tối đa đội, trạng thái, mô tả giải thưởng nếu có. | R-48, R-49, R-50, R-53 |
| TEM | Team | Phụ thuộc | Hồ sơ đội nộp đăng ký và theo dõi sau xét duyệt. Một hồ sơ giữ cả giai đoạn xét và vòng đời đăng ký. | Người nộp, trạng thái đăng ký, kết quả xét và lịch sử cần thiết. | R-50, R-51, R-52, R-54, R-56, R-58 |
| MBR | Team Member | Liên kết | Một người chơi trong một đội của một giải. Cần dữ liệu có thể nhận diện để chặn một người tham gia hai đội. | Căn cứ nhận diện người chơi trong giải, chờ OQ-013; chưa bắt buộc tài khoản cho thành viên. | R-52 |
| MAT | Match | Phụ thuộc | Trận thực trong nhánh loại trực tiếp. Cần dữ liệu đội, lịch, điểm và trạng thái để xếp và ghi kết quả. | Vòng, giờ dự kiến/thực tế, trạng thái và vị trí trận. | R-13, R-53, R-54, R-55, R-57, R-59 |
| RES | Match Result Revision | Phụ thuộc | Bằng chứng kết quả đã ghi và lần hiệu chỉnh, giữ lịch sử có thể kiểm lại thứ tự. | Điểm số, đội thắng, thời điểm, người thao tác và phiên bản hiện hành. | R-55, R-56 |
| ADV | Match Progression | Liên kết | Chuyển một suất vào trận đích từ trận nguồn hoặc từ đội được BYE. BYE không cần tạo trận thực chỉ để giữ sân. | Điều kiện tiến vòng, vị trí nhận và căn cứ đội được chuyển. | R-57, R-58, R-59 |

## Giá trị và dấu vết

| Mã | Giá trị | Nằm trong | Thông tin cần giữ |
| --- | --- | --- | --- |
| V-01 | Liên hệ và ngữ cảnh phục vụ | Account, Booking, Order | Walk-in ở Booking giữ tên, điện thoại. Order gắn Booking có thể truy ngược ngữ cảnh đó. Bán độc lập ghi liên hệ theo nghiệp vụ áp dụng, không mặc định tạo Account. |
| V-02 | Giá đã xác nhận | Booking, Order Item, Coach Reservation | Giá trị đã chốt, căn cứ từng block hoặc giá giờ, lượng và thành tiền lịch sử. Thay mức cấu hình không đổi lịch sử. |
| V-03 | Dấu vết nghiệp vụ | Booking, Order, Court Allocation, Coach Reservation, Financial Transaction | Nguồn yêu cầu, tác nhân hoặc hệ thống, mốc thời gian, kết quả cũ/mới đủ để đối chiếu hủy, đổi lịch, giữ, giải phóng và xác nhận phục vụ. |
| V-04 | Xác minh và chứng cứ | Account, Payment Attempt, Financial Transaction, Voucher Usage | Tham chiếu và bằng chứng nguồn được phép lưu. Xác minh email riêng với quyền sở hữu số điện thoại. Giữ bằng chứng thu, hoàn, tiền dư/muộn và căn cứ khôi phục voucher. |
| V-05 | Khả dụng và giá giờ | Coach | Các khoảng khả dụng và căn cứ giá giờ. Lượt thuê xác nhận giữ giá lịch sử. |
| V-06 | Điểm số và vị trí nhánh | Match Result Revision, Match Progression | Điểm số, đội thắng, căn cứ kết quả và vị trí nhận suất. Quy cách điểm và định danh người chơi chờ OQ-013. |

Team giữ cả hồ sơ đăng ký và vòng đời đội. BYE là căn cứ tiến vòng; không cần trận giả để chiếm sân. Payment Attempt giữ lần thử, còn Financial Transaction giữ hồ sơ khoản tiền/hoàn và trạng thái ghi nhận. Báo cáo, số dư điểm, chứng từ trình bày và khả dụng là kết quả tổng hợp. Membership Package và Branch Inventory nằm ngoài phạm vi.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp CDM cho Mission 05.
