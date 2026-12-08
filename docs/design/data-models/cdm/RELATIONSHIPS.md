# Quan hệ và ràng buộc khái niệm

**Phiên bản** 0.1
**Trạng thái** DRAFT — FOR TEAM REVIEW

[Chỉ mục](README.md) · [Thực thể](ENTITY_CATALOG.md) · [Truy vết và kịch bản](TRACEABILITY.md)

**A trên một B** đếm cá thể A ứng với một B, và ngược lại. Minimum bằng 0 là tham gia tùy chọn. Điều kiện theo trạng thái có thể siết giới hạn. Ví dụ, Booking chưa phân sân không có Allocation, nhưng khi giữ hoặc xác nhận phải phân đủ.

| Mã | A | Quan hệ nghiệp vụ | B | A trên một B | B trên một A | Điều kiện và ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | BRN | Phân công Staff | ACC | 0..1 | 0..* | Mỗi Staff thuộc đúng một Branch tại một thời điểm. Admin và Customer không tham gia quan hệ phân công Staff. |
| R-02 | BRN | Địa điểm sân | CRT | 1 | 0..* | Court thuộc đúng địa điểm vật lý. |
| R-03 | CTY | Phân loại sân | CRT | 1 | 0..* | Một Court thuộc đúng một loại. |
| R-04 | BRN | Giờ hoạt động | HRS | 1 | 0..* | Mỗi khoảng mở thuộc một Branch. Kiểm giờ theo thứ và không qua đêm khi tiếp nhận Booking. |
| R-05 | BRN | Giá theo chi nhánh | PRC | 1 | 0..* | Phạm vi giá gồm chi nhánh, loại, nhóm ngày, khung giờ và hiệu lực. |
| R-06 | CTY | Giá theo loại sân | PRC | 1 | 0..* | Một quy tắc áp cho một loại. Các mức cùng áp dụng không chồng nhau. Thiếu giá block thì từ chối đặt. |
| R-07 | BRN | Địa điểm buổi chơi | BKG | 1 | 0..* | Mọi sân và HLV thuộc Booking phải khớp chi nhánh. |
| R-08 | CTY | Loại sân yêu cầu | BKG | 1 | 0..* | Một buổi yêu cầu một loại, có thể nhiều sân. |
| R-09 | ACC | Customer nhận dịch vụ | BKG | 0..1 | 0..* | Nếu liên kết thì vai trò là Customer. Walk-in không cần Account và ghi tên, điện thoại theo BR-022. |
| R-10 | ACC | Người thao tác mở lượt | BKG | 0..1 | 0..* | Phân biệt người mở lượt với khách được phục vụ. Tác nhân nội bộ có thể ghi nguồn hệ thống cho lượt sinh/điều phối tự động, vẫn giữ dấu vết của yêu cầu. |
| R-11 | CRT | Sân được phân | ALL | 1 | 0..* | Mỗi phân bổ cho một sân. Lịch hiệu lực gồm online hold còn hạn, Booking và các lịch chiếm sân khác. |
| R-12 | BKG | Mục đích Booking | ALL | 0..1 | 0..* | Một Allocation chỉ thuộc Booking nếu mục đích là Booking. Khi giữ/xác nhận phải có đủ phân bổ hiệu lực cho số sân đã yêu cầu, cùng loại, chi nhánh và khoảng. Giữ lịch sử hết hạn/thay sân. |
| R-13 | MAT | Mục đích trận đấu | ALL | 0..1 | 0..* | Sân phân cho trận thực phải cùng Branch với Tournament của trận. Lưu lịch sử xếp lại. BYE không tạo phân bổ. |
| R-14 | MNT | Mục đích bảo trì | ALL | 0..1 | 0..* | Phân bổ bảo trì có căn cứ Maintenance. Một yêu cầu lịch chỉ chiếm sân khi phân bổ hiệu lực hợp lệ. |
| R-15 | SER | Mẫu lặp tuần | SLT | 1 | 1..* | Chuỗi có ít nhất một cặp thứ/khoảng; nhiều slot có thể cùng thứ. Không suy ra quy tắc từ các Booking đã sinh. |
| R-16 | SLT | Buổi gốc dự kiến | OCC | 1 | 0..* | Buổi gốc gắn slot tạo ra nó. Giữ thông tin gốc qua việc đổi lịch, không thay bằng ngày giờ đã đổi. |
| R-17 | OCC | Buổi đã sinh | BKG | 0..1 | 0..1 | Booking đơn không có Occurrence. Mỗi buổi gốc đã xác nhận sinh tối đa một Booking. Buổi đã hủy vẫn có dấu vết để không sinh lại. |
| R-18 | BRN | Chi nhánh chuỗi | SER | 1 | 0..* | Căn cứ chọn buổi và lịch. Booking sinh ra cùng chi nhánh. |
| R-19 | CTY | Loại sân yêu cầu của chuỗi | SER | 1 | 0..* | Mẫu sử dụng loại sân được yêu cầu khi tạo chuỗi. Số sân được ghi ở yêu cầu. |
| R-20 | ACC | Người yêu cầu chuỗi | SER | 0..1 | 0..* | Liên kết Account đứng tên nếu có, tách với người thực hiện thao tác khi hỗ trợ. Kiểm xác thực và quyền theo SD-03. Nguồn yêu cầu và chủ thể buổi đã sinh vẫn truy được qua chuỗi và Booking. |
| R-21 | BKG | Order chính | ORD | 0..1 | 1 | Booking đã ghi theo luồng nghiệp vụ có đúng một Order chính. Order chính phải liên kết Booking; Order bổ sung hoặc độc lập không tham gia cạnh này. |
| R-22 | BKG | Order dịch vụ bổ sung | ORD | 0..1 | 0..* | Order bổ sung gắn đúng một Booking. Ba trường hợp chính, bổ sung, độc lập loại trừ nhau. Order độc lập không có Booking ở cả hai cạnh. |
| R-23 | BRN | Chi nhánh phục vụ Order | ORD | 1 | 0..* | Order độc lập tại sân vẫn có địa điểm. Order gắn Booking dùng chi nhánh của Booking. |
| R-24 | ACC | Customer sử dụng Order | ORD | 0..1 | 0..* | Chỉ liên kết Account Customer nếu xác định có tài khoản. Giao dịch walk-in giữ ngữ cảnh khách đã thu nhận, lấy từ Booking nếu có. Bán độc lập không mặc định tạo Account. |
| R-25 | ACC | Người mở Order | ORD | 0..1 | 0..* | Ghi Account thao tác khi có; nguồn tự sinh có dấu vết của Booking/chuỗi. Người thao tác và Customer không cùng một vai trò nghiệp vụ. |
| R-26 | ORD | Các khoản của Order | ITM | 1 | 0..* | Order đang lập có thể chưa có dòng. Trước khi xác lập khoản phải thu cần có khoản áp dụng hợp lệ. Giữ lượng, đơn giá, thành tiền lịch sử. |
| R-27 | BRN | Phục vụ tại chi nhánh | OFR | 1 | 0..* | Cấu hình tại địa điểm; khả dụng do Staff xác nhận trước thu. |
| R-28 | SVC | Dịch vụ được chào | OFR | 1 | 0..* | Cùng dịch vụ có thể có giá/trạng thái theo chi nhánh. Không biểu diễn tồn kho. |
| R-29 | OFR | Nguồn khoản thuê/bán | ITM | 0..1 | 0..* | Khoản dịch vụ vợt/nước liên kết chào dịch vụ phù hợp. Phí sân/HLV không phụ thuộc chào vợt/nước. Sửa danh mục không sửa tiền lịch sử. |
| R-30 | BRN | Nơi hoạt động HLV | COA | 1 | 0..* | Một Coach thuộc một Branch; không suy ra Account của Coach. |
| R-31 | COA | Người dạy đã đặt | CRS | 1 | 0..* | Kiểm không chồng lượt thuê độc lập còn hiệu lực của cùng HLV. |
| R-32 | BKG | Buổi có thuê HLV | CRS | 1 | 0..* | Lượt thuê nằm trong khoảng Booking và cùng chi nhánh. Nếu đặt cùng sân, chỉ xác nhận khi đủ cả hai. |
| R-33 | CRS | Căn cứ khoản phí HLV | ITM | 0..1 | 0..* | Khoản phí thuê xác định lượt thuê tương ứng. Các khoản của lượt thuê có thể từ Order chính hoặc bổ sung hợp lệ. Giữ lịch sử khoản và giá. |
| R-34 | ORD | Lần thu được yêu cầu | PAT | 1 | 0..* | Giữ nhiều lần thất bại. Lần chờ/chưa rõ phải dùng lại hoặc đối soát; chỉ thử lại sau thất bại được xác minh. |
| R-35 | PAT | Kết quả theo tham chiếu lần thử | FTX | 0..1 | 0..* | Liên kết nếu đối chiếu được. Khoản thực nhận đến muộn hoặc khác tham chiếu vẫn giữ chứng cứ. Kết quả lặp không sinh khoản tiền mới. |
| R-36 | ORD | Ngữ cảnh Order đối soát | FTX | 0..1 | 0..* | Khoản đang đối soát có thể chưa xác định Order. Biết Order liên quan vẫn chưa đồng nghĩa ghi khoản thu hợp lệ. |
| R-37 | ORD | Khoản thu hợp lệ ghi cho Order | FTX | 0..1 | 0..1 | Order chỉ có tối đa một khoản thu xác minh đủ tiền và hợp lệ. Khoản dư/đến muộn có chứng cứ vẫn có thể chưa ghi cho Order. Khi ghi nhận, Order ở R-36 và Order của Payment Attempt theo R-35/R-34 nếu có phải cùng Order ở R-37. Lệch tham chiếu hoặc chưa xác minh thì giữ chứng cứ để đối soát, chưa ghi thu hợp lệ. |
| R-38 | FTX | Khoản hoàn dẫn về khoản thu gốc | FTX | 0..1 | 0..* | Chiều trái là giao dịch thu gốc. Khoản hoàn hợp lệ có đúng một gốc, chỉ ghi thành công khi có bằng chứng, không vượt số đủ điều kiện và không sửa khoản thu gốc. |
| R-39 | ACC | Chủ sổ điểm | PIN | 1 | 0..* | Chỉ Customer có tài khoản. Cộng khi Order đã thu và hoàn thành phục vụ, gồm Order độc lập đủ điều kiện. |
| R-40 | ORD | Order đủ điều kiện điểm | PIN | 0..1 | 0..* | Giao dịch cộng điểm phải có đúng một nguồn Order đủ thu và phục vụ xong; điều chỉnh theo hoàn truy về Order nếu biết. Customer của Order nguồn phải khớp chủ thể Point Transaction. Trừ điểm đổi voucher dùng nguồn đổi. |
| R-41 | FTX | Điều chỉnh do hoàn | PIN | 0..1 | 0..* | Giao dịch điểm do hoàn có đúng giao dịch hoàn nguồn và được chống lặp. Xử lý điểm đã tiêu chờ OQ-010. |
| R-42 | VOF | Ưu đãi phát hành | VOU | 1 | 0..* | Voucher cấp có một nguồn ưu đãi và giữ điều kiện áp dụng lúc cấp. |
| R-43 | ACC | Voucher thuộc Customer | VOU | 1 | 0..* | Một chủ thể, cấm chuyển nhượng, nhất quán chủ thể giao dịch đổi. |
| R-44 | PIN | Trừ điểm khi phát hành | VOU | 1 | 0..1 | Voucher đã phát hành có một khoản trừ điểm đổi tương ứng. Chỉ giao dịch điểm loại đổi tham gia và không trừ lặp. |
| R-45 | VOU | Lịch sử vòng sử dụng | VUS | 1 | 0..* | Một voucher có thể có nhiều lượt lịch sử đã giải phóng hoặc khôi phục. Không có hai lượt giữ/dùng còn hiệu lực đồng thời. |
| R-46 | ORD | Order áp voucher | VUS | 1 | 0..* | Chỉ Order chính có phí sân, đủ điều kiện và số phải thu dương. Customer của Order phải khớp Customer sở hữu voucher. Tối đa một voucher hiệu lực trên Order; lịch sử có thể có nhiều lượt. |
| R-47 | FTX | Căn cứ khôi phục do hoàn | VUS | 0..1 | 0..* | Nếu khôi phục do hoàn, phải có giao dịch hoàn đủ đủ điều kiện và voucher còn hạn. Chỉ liên kết khi áp dụng chính sách đã duyệt. Không tự trả lại điểm đổi. |
| R-48 | BRN | Giải của chi nhánh | EVT | 1 | 0..* | Mỗi giải một chi nhánh, không giải liên chi nhánh. |
| R-49 | ACC | Admin tạo giải | EVT | 1 | 0..* | Account tạo giải là Admin. Staff vận hành trong Branch được gán, không nhầm với quyền tạo. |
| R-50 | EVT | Đăng ký đội trong giải | TEM | 1 | 0..* | Mỗi đội đăng ký một giải. Số đội xác nhận không vượt giới hạn cấu hình. |
| R-51 | ACC | Customer nộp đội | TEM | 1 | 0..* | Người nộp là Customer. Không suy diễn mỗi thành viên phải có Account hoặc người nộp bắt buộc thi đấu. |
| R-52 | TEM | Hai thành viên đội | MBR | 1 | 0..2 | Khi đăng ký hợp lệ/xác nhận có đúng hai người. Một người chỉ có một đội trong cùng giải; định danh người chơi chờ OQ-013. |
| R-53 | EVT | Trận thuộc giải | MAT | 1 | 0..* | Trận thực, ở đúng chi nhánh giải. Nhánh BYE không chiếm sân. |
| R-54 | MAT | Đội tham gia trận | TEM | 0..* | 0..2 | Một trận chưa đủ đội có thể trống suất; trận thực sẵn sàng thi đấu có đúng hai đội khác nhau của cùng giải. Kiểm trùng giờ sân, đội và người. |
| R-55 | MAT | Lịch sử kết quả | RES | 1 | 0..* | Mỗi bản kết quả ghi cho một trận, một kết quả hiện hành khi có. Lưu bằng chứng sửa và chặn ghi đè trận sau đã đấu. |
| R-56 | TEM | Đội thắng được ghi | RES | 1 | 0..* | Đội thắng phải là đội tham gia trận và thuộc cùng giải. |
| R-57 | MAT | Trận nguồn tiến vòng | ADV | 0..1 | 0..1 | Nếu tiến từ trận thì phải có đúng một trận nguồn. Nếu tiến do BYE thì không có trận nguồn. Một trận có tối đa một đường tiến cho đội thắng. Trận nguồn và trận đích cùng Tournament. |
| R-58 | TEM | Đội nguồn BYE | ADV | 0..1 | 0..* | Nếu đường đi là BYE thì có đúng một đội nguồn, cùng giải. Nguồn BYE và nguồn trận loại trừ nhau. |
| R-59 | MAT | Trận nhận suất tiến vòng | ADV | 1 | 0..2 | Mỗi đường có đúng trận đích. Một trận nhận tối đa hai suất, mỗi suất riêng. Trận đích cùng Tournament với trận nguồn nếu có. Đích sau nguồn, không vòng lặp, không sửa làm ghi đè trận sau đã đấu. |

## Ràng buộc theo điều kiện nghiệp vụ

| Mã | Điều kiện | Quan hệ và nguồn |
| --- | --- | --- |
| C-01 | Staff chỉ thao tác ở Branch được gán. Admin chọn địa điểm khi vận hành. Phân biệt Customer nhận dịch vụ với Account thao tác. | R-01, R-07, R-09/10, R-23/24/25, R-48/49 · BR-001, BR-022, BR-024 |
| C-02 | Mỗi Allocation có đúng một mục đích R-12, R-13 hoặc R-14. Online hold là trạng thái của phân bổ Booking. Giữ còn hạn chiếm sân; lịch đã hết hạn vẫn lưu để đối soát. | R-11/12/13/14 · BR-003, BR-017, BR-045 · FIND-REQ-017 |
| C-03 | Phân bổ sân hiệu lực không chồng nhau. Kiểm và giữ đủ sân cùng chi nhánh, loại và khoảng trong một thao tác được bảo vệ. Khi đổi, chỉ trả suất cũ sau khi giữ được suất mới. Thất bại không giữ sân lẻ. | R-02/03/07/08/11/12 · BR-005, BR-019, BR-023, BR-038 |
| C-04 | Slot ghi thứ và khoảng trong mẫu lặp. Định danh buổi dựa vào chuỗi, slot và thời gian gốc. Đổi Booking không đổi buổi gốc, hủy không xóa bằng chứng chống sinh lại. Không tự xác nhận buổi xung đột. | R-15/16/17/18/19 · BR-006, BR-033, BR-034 |
| C-05 | Vai trò Order chính, bổ sung và độc lập loại trừ nhau. Giữ số tiền và giá lịch sử. Dịch vụ sau thu dùng Order mới. Staff xác nhận khả dụng trước thu. | R-21 đến R-29 · BR-007, BR-040, BR-041 |
| C-06 | Lượt HLV nằm trong Booking đúng chi nhánh và đúng khoảng; lượt độc lập còn hiệu lực không chồng. Đặt chung chỉ xác nhận khi giữ đủ sân và HLV. | R-12, R-30/31/32/33 · BR-009, BR-028, BR-042 |
| C-07 | Một Order có tối đa một khoản thu hợp lệ. Tách thực nhận có chứng cứ, ghi thu hợp lệ và đối soát. Giữ khoản dư/muộn kèm tham chiếu. Callback lặp trả kết quả cũ, khoản khác tham chiếu giữ bằng chứng riêng. Trước khi ghi thu, mọi liên kết Order đã xác định qua lần thử, ngữ cảnh và ghi nhận phải cùng Order. Lệch tham chiếu hoặc chưa xác minh giữ chứng cứ để đối soát. Tiền muộn không phục hồi Booking đã hết giữ. | R-34/35/36/37 · BR-012, BR-031, BR-045 · OQ-012, FIND-REQ-015 |
| C-08 | Khoản hoàn có gốc, trần đủ điều kiện và bằng chứng thành công. Hoàn một phần giữ lịch sử riêng, không thay số tiền đã thu. | R-37/38 · BR-032, BR-046 |
| C-09 | Ghi điểm một lần khi Customer có tài khoản và Order đủ điều kiện đã thu và đã hoàn tất phục vụ, gồm Order độc lập. Customer của Order phải khớp chủ thể Point Transaction hoặc chủ voucher tương ứng. Chưa xác định đúng chủ thể thì chưa ghi tác động. Điều chỉnh theo hoàn dùng nguồn giao dịch. Voucher trừ điểm khi cấp, giữ/dùng theo lượt hiệu lực và phục hồi đủ điều kiện mà không tự trả điểm đổi. | R-39 đến R-47 · BR-010, BR-029, BR-030, BR-035, BR-043, BR-044 · UC-R-001 |
| C-10 | Đội hợp lệ có hai người, mỗi người chỉ thuộc một đội trong một giải, không vượt sức chứa. Xác nhận kết thúc xét duyệt nhưng giữ vòng đời đội. | R-48/49/50/51/52 · BR-013, BR-027, BR-047 · OQ-013 |
| C-11 | Kiểm trùng sân, đội và người khi xếp trận. Sân phân phải cùng Branch với Tournament. Trận nguồn và trận đích của đường tiến vòng phải cùng Tournament. Chỉ một kết quả hiện hành và giữ lịch sử sửa. Nguồn tiến vòng là trận hoặc đội BYE và có đúng một trận đích. Không ghi đè trận sau đã đấu. | R-13, R-53 đến R-59 · BR-017, BR-026 |
| C-12 | Giữ riêng trạng thái Booking, Order, phân bổ và khoản tiền khi hủy, no-show hay không cung cấp dịch vụ. Không tự gán trạng thái kết thúc Order. | R-12/21/22/37/38 · BR-021, BR-025, BR-046 · FIND-REQ-014 |
| C-13 | Mỗi block trong khoảng đặt cần đúng giá áp dụng. Giá xác nhận không bị thay bằng giá cấu hình mới. | R-04/05/06/07/21/26 · BR-002, BR-004, BR-037, BR-040 |

Nguyên tử, chống trùng và không chồng lịch là điều kiện nghiệp vụ. Cách cài đặt khóa, kiểu dữ liệu hoặc ràng buộc lưu trữ thuộc pha sau.

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Tạo bản nháp CDM cho Mission 05.
