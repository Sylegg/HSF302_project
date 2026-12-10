# Vòng đời nghiệp vụ

- **Phiên bản** 0.2
- **Trạng thái** DRAFT — FOR TEAM REVIEW
- **Mục đích** Làm rõ trạng thái, điều kiện chuyển và tác động liên nghiệp vụ để nhóm review.

## Tài liệu liên quan

[Danh mục](../README.md) · [Luồng nghiệp vụ](07_BUSINESS_WORKFLOWS.md) · [Câu hỏi mở](08_OPEN_QUESTIONS.md) · [Truy vết](10_REQUIREMENTS_TRACEABILITY.md)

Tên trạng thái và cách biểu diễn là **PROPOSED** ở cấp nghiệp vụ. Bảng thực hiện chính sách đã duyệt, trừ dòng ghi cụ thể là đề xuất hoặc chờ OQ. Không có chuyển đi từ trạng thái kết thúc. Một lần thu/hoàn, một lượt phân bổ hoặc một Booking mới có lịch sử riêng. Khi hành động thiếu quyền, không đủ điều kiện hoặc tranh trạng thái, giữ kết quả đã xác nhận, báo lý do và thực hiện theo chính sách ngoại lệ đã duyệt.

## Booking

- **Ban đầu** Yêu cầu.
- **Hợp lệ** Yêu cầu, Đang giữ online, Đã xác nhận, Từ chối, Hết giữ, Đã check-in, Hoàn tất, No-show, Đã hủy.
- **Kết thúc** Hoàn tất, Đã hủy, No-show, Hết giữ, Từ chối.
- **Truy vết** BR-005, BR-017, BR-020, BR-021, BR-023, BR-038, BR-039, BR-042, BR-045; WF-003, WF-005, WF-016, WF-017, WF-018, WF-019, WF-020; AC-003, AC-016, AC-017, AC-020, AC-038, AC-039, AC-040, AC-041, AC-049, AC-051, AC-054, AC-056.
- **Ngoại lệ còn mở** OQ-003, OQ-004, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Yêu cầu | Đang giữ online | Hệ thống kiểm yêu cầu online | Giá và toàn bộ sân/HLV nếu yêu cầu chung có thể giữ | Lập Order chính, giữ tài nguyên và voucher nếu áp dụng. |
| Yêu cầu | Đã xác nhận | Hệ thống hoặc Staff/Admin ghi đặt tại sân | Kiểm quyền, giá và giữ đủ tài nguyên | Ghi phân sân và mã Order; có thể chưa thu. |
| Yêu cầu | Từ chối | Hệ thống kiểm khả dụng | Thiếu một tài nguyên, cấu hình hoặc quyền | Không giữ một phần; trả nguyên nhân. |
| Đang giữ online | Đã xác nhận | Hệ thống đối soát thanh toán | Thu đủ được xác minh, giữ chưa hết hạn | Ghi xác nhận và hiển thị mã sân. |
| Đang giữ online | Hết giữ | Hệ thống đến mốc hết hạn | Tối đa 15 phút và không sau giờ bắt đầu | Trả sân, HLV nếu giữ chung, và voucher. Tiền muộn xử lý ở Payment. |
| Đã xác nhận | Đã xác nhận | Customer/Staff/Admin đổi lịch | Trước giờ bắt đầu; giữ đủ suất mới; chưa thu hoặc đã thu cùng giá | Cập nhật lịch, chỉ tính lại giá với chưa thu. Đã thu khác giá dùng hủy/xét hoàn/giao dịch mới; OQ-004 cho cửa sổ không hoàn. |
| Đã xác nhận | Đã check-in | Staff/Admin ghi khách đến | Trong cửa sổ sớm tối đa 15 phút; thu đủ nếu tại sân | Ghi giờ đến; không bàn giao sân khi chưa khả dụng. |
| Đã check-in | Hoàn tất | Staff/Admin check-out | Đến mốc bàn giao hợp lệ | Trả tài nguyên, cập nhật phục vụ để xét điểm. |
| Đã xác nhận | No-show | Staff/Admin xử lý | Đã qua 15 phút, chưa check-in | Trả tài nguyên, không đủ điều kiện hoàn vì no-show. |
| Đã xác nhận | Đã hủy | Customer hoặc người có quyền yêu cầu | Hủy trước giờ chơi hoặc có căn cứ do cơ sở | Giải phóng suất; xét hoàn riêng nếu đủ căn cứ. |

## Order

- **Ban đầu** Đang lập.
- **Hợp lệ** Đang lập, Chờ thu, Đã thu đủ, Hoàn tất, Đã hủy.
- **Kết thúc** Hoàn tất, Đã hủy.
- **Truy vết** BR-007, BR-012, BR-040; WF-007, WF-008, WF-009, WF-014, WF-015; AC-007, AC-014, AC-015, AC-050.
- **Ngoại lệ còn mở** OQ-006, OQ-007, OQ-008, OQ-011, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Đang lập | Chờ thu | Customer/Staff/Admin chốt khoản | Có giá/số lượng; dịch vụ đã xác nhận; voucher hợp lệ nếu có | Ghi số phải thu; Order chính hoặc Order bổ sung/độc lập hợp lệ. |
| Chờ thu | Đang lập | Người có quyền yêu cầu sửa | Chưa thu; điều kiện sửa được duyệt | Giữ lịch sử thay đổi; kiểm voucher và giá lại. Ngoại lệ chờ OQ-007. |
| Chờ thu | Đã thu đủ | Hệ thống hoặc Staff/Admin ghi kết quả | Xác minh đủ một lần theo Payment | Giữ nguyên số tiền từ đây. Dịch vụ sau thu tạo Order khác. |
| Đã thu đủ | Hoàn tất | Hệ thống/Staff kết thúc phục vụ | Dịch vụ đã hoàn thành | Xét điểm. Hoàn sau đó là giao dịch riêng, không ghi đè Order. |
| Đang lập hoặc Chờ thu | Đã hủy | Tác nhân có quyền hủy | Trạng thái và chính sách cho phép | Xử lý giữ voucher và tài nguyên theo đối tượng liên quan. |

## Payment

- **Ban đầu** Chờ kết quả.
- **Hợp lệ** Chờ kết quả, Chờ đối soát, Thu thành công, Hoàn thành công, Thất bại.
- **Kết thúc** Thu thành công, Hoàn thành công, Thất bại.
- **Truy vết** BR-012, BR-025, BR-031, BR-032, BR-045, BR-046; WF-014, WF-015, WF-030; AC-014, AC-015, AC-032, AC-043, AC-054, AC-055, AC-058.
- **Ngoại lệ còn mở** OQ-011, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Chờ kết quả | Chờ đối soát | Hệ thống hoặc Admin nhận kết quả | Chưa rõ hoặc tiền tới khi giữ đã hết | Không xác nhận Booking hết giữ; giữ chứng từ để xử lý. |
| Chờ kết quả hoặc Chờ đối soát | Thu thành công | Hệ thống hoặc người được quyền ghi | Xác minh đúng đủ tiền, tham chiếu, chưa có lần thu thành công | Cập nhật Order một lần. Chỉ xác nhận Booking online nếu giữ còn hiệu lực. |
| Chờ kết quả hoặc Chờ đối soát | Hoàn thành công | Admin duyệt và ghi đối soát | Giao dịch hoàn riêng, có giao dịch gốc, đủ căn cứ/trần và có bằng chứng thành công | Cập nhật thực thu, xét điều chỉnh điểm/voucher. Giữ nguyên lần thu gốc. |
| Chờ kết quả hoặc Chờ đối soát | Thất bại | Hệ thống xác nhận lỗi | Có kết quả từ chối xác minh được | Ghi kết quả lần thử. Thử lại tạo lần mới; giải phóng giữ voucher theo chính sách. |

## Phân bổ sân

- **Ban đầu** Chờ phân.
- **Hợp lệ** Chờ phân, Đã phân, Từ chối, Đang sử dụng, Đã giải phóng, Hết hiệu lực.
- **Kết thúc** Đã giải phóng, Hết hiệu lực, Từ chối.
- **Truy vết** BR-003, BR-005, BR-017, BR-019, BR-038, BR-045; WF-003, WF-004, WF-021, WF-024; AC-003, AC-004, AC-021, AC-024, AC-048, AC-049, AC-054.
- **Ngoại lệ còn mở** OQ-003, OQ-004, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Chờ phân | Đã phân | Hệ thống giữ/xác nhận hoặc điều phối giải/bảo trì | Mọi sân phù hợp và rảnh toàn khoảng | Ghi lịch hiệu lực trong cùng thao tác bảo vệ. Trạng thái chờ không tự chiếm sân. |
| Chờ phân | Từ chối | Hệ thống kiểm lịch | Thiếu sân hoặc có xung đột | Không giữ một phần, không thay lịch hiện có. |
| Đã phân | Đang sử dụng | Staff/Admin bàn giao | Sân đã khả dụng và sự kiện/Booking đủ điều kiện | Ghi bắt đầu sử dụng. |
| Đã phân | Đã giải phóng | Staff/Admin điều phối thay sân | Sân cũ mất khả dụng, sân mới đã được giữ hợp lệ | Giữ lịch sử phân cũ; tạo phân bổ mới. |
| Đã phân hoặc Đang sử dụng | Đã giải phóng | Staff/Admin hoặc hệ thống kết thúc, hủy hoặc no-show | Có căn cứ giải phóng hợp lệ | Trả suất và không xóa lịch sử. |
| Đã phân | Hết hiệu lực | Hệ thống hết hạn giữ online | Giữ hết hiệu lực | Trả suất; tiền muộn chỉ đối soát. |

## Voucher

- **Ban đầu** Khả dụng.
- **Hợp lệ** Khả dụng, Đang giữ, Đã dùng, Hết hạn.
- **Kết thúc** Hết hạn.
- **Truy vết** BR-011, BR-029, BR-030, BR-035, BR-044; WF-012, WF-013, WF-014, WF-030; AC-012, AC-013, AC-053, AC-054.
- **Ngoại lệ còn mở** OQ-011, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Khả dụng | Đang giữ | Customer yêu cầu áp | Order chính có phí sân, còn hạn, đủ điều kiện, số thu dương | Giữ cho một Order trong mốc chờ áp dụng. |
| Đang giữ | Đã dùng | Hệ thống nhận thanh toán | Xác minh thu thành công trên Order giữ | Ghi đã dùng một lần. |
| Đang giữ | Khả dụng | Hệ thống xử lý lỗi/hết lượt giữ | Lần thu thất bại hoặc giữ hết hạn, voucher vẫn còn hạn | Trả voucher; không tăng điểm. |
| Đã dùng | Khả dụng | Hệ thống xử lý hoàn đủ | Hoàn đủ đạt điều kiện và voucher còn hạn | Khôi phục voucher, không tự trả điểm đổi. |
| Khả dụng, Đang giữ hoặc Đã dùng | Hết hạn | Hệ thống tới hạn voucher | Đã tới hạn sử dụng | Ngừng áp mới; không trả điểm chỉ vì hết hạn. |

## Lượt thuê HLV

- **Ban đầu** Yêu cầu.
- **Hợp lệ** Yêu cầu, Đang giữ, Đã xác nhận, Từ chối, Hết giữ, Hoàn tất, Đã hủy.
- **Kết thúc** Hoàn tất, Đã hủy, Từ chối, Hết giữ.
- **Truy vết** BR-009, BR-028, BR-042, BR-046; WF-003, WF-010, WF-030; AC-010, AC-037, AC-047, AC-051, AC-055.
- **Ngoại lệ còn mở** OQ-004, OQ-009, OQ-012.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Yêu cầu | Đang giữ | Hệ thống nhận yêu cầu chung online | Đủ sân và HLV, đúng khoảng/chi nhánh | Giữ cả hai tài nguyên hoặc không giữ. |
| Yêu cầu hoặc Đang giữ | Đã xác nhận | Hệ thống hoặc Staff/Admin xác nhận | Có Booking phù hợp, HLV khả dụng và thỏa phương thức thanh toán | Ghi lượt HLV và khoản vào Order. |
| Yêu cầu | Từ chối | Hệ thống kiểm khả dụng | HLV không đáp ứng | Không bỏ HLV khỏi yêu cầu chung. |
| Đang giữ | Hết giữ | Hệ thống hết giữ Booking | Giữ online đã hết hạn | Trả lịch HLV cùng tài nguyên liên quan. |
| Đã xác nhận | Đã xác nhận | Customer hoặc Staff/Admin đổi lịch | Kiểm lại HLV và Booking trước khi đổi | Giữ kết quả cũ nếu thất bại. |
| Đã xác nhận | Hoàn tất | Người có quyền ghi phục vụ | Buổi HLV đã cung cấp | Cập nhật hoàn thành để xét điểm theo Order. |
| Đã xác nhận | Đã hủy | Người có quyền xử lý | Hủy hợp lệ hoặc cơ sở không cung cấp | Trả lịch; nếu không cung cấp, xét hoàn phần bị ảnh hưởng. |

## Giải đấu

- **Ban đầu** Nháp.
- **Hợp lệ** Nháp, Mở đăng ký, Đóng đăng ký, Đang diễn ra, Hoàn tất, Đã hủy.
- **Kết thúc** Hoàn tất, Đã hủy.
- **Truy vết** BR-013, BR-017, BR-026, BR-027, BR-047; WF-022, WF-023, WF-024, WF-025; AC-022, AC-023, AC-024, AC-025, AC-036.
- **Ngoại lệ còn mở** OQ-013.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Nháp | Mở đăng ký | Admin công bố | Một chi nhánh, đã cấu hình giới hạn và thể thức | Mở cho Customer nộp đội đôi. |
| Mở đăng ký | Đóng đăng ký | Admin/Staff đúng quyền đóng | Đến mốc hoặc thao tác được phép | Chốt đội đủ điều kiện để xếp trận. |
| Đóng đăng ký | Đang diễn ra | Người vận hành công bố và bắt đầu lịch | Đã xếp nhánh và xử lý BYE, không xung đột sân | Ghi lịch trận và phân bổ sân. |
| Đang diễn ra | Hoàn tất | Người có quyền chốt kết quả | Đủ kết quả theo thể thức | Ghi kết quả giải. |
| Nháp, Mở đăng ký, Đóng đăng ký hoặc Đang diễn ra | Đã hủy | Người có quyền xử lý ngoại lệ | Điều kiện, giai đoạn và quyền hủy còn theo OQ-013 | PROPOSED: ghi lý do và xử lý đăng ký/trận/sân theo quyết định được duyệt. |

## Đăng ký giải

- **Ban đầu** Đã nhận.
- **Hợp lệ** Đã nhận, Đã xác nhận, Từ chối, Đã rút, Đã kết thúc tham gia.
- **Kết thúc** Từ chối, Đã rút, Đã kết thúc tham gia.
- **Truy vết** BR-013, BR-027, BR-047; WF-023, WF-024, WF-025; AC-023, AC-024, AC-036.
- **Ngoại lệ còn mở** OQ-013.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Đã nhận | Đã xác nhận | Hệ thống xét đăng ký | Giải mở, đúng hai người, không trùng đội, còn suất | Hoàn tất xét duyệt tự động; đăng ký vẫn có thể chuyển tiếp. |
| Đã nhận | Từ chối | Hệ thống xét đăng ký | Không đủ điều kiện hoặc hết suất | Ghi kết quả từ chối. |
| Đã xác nhận | Đã rút | Người có quyền ghi rút | Danh tính, mốc và quyền rút theo OQ-013 | PROPOSED: cập nhật suất/nhánh theo quyết định duyệt. |
| Đã xác nhận | Đã kết thúc tham gia | Hệ thống/Staff chốt theo giải | Đội kết thúc hành trình theo thể thức | PROPOSED: giữ lịch sử đội và kết quả. |

## Trận đấu

- **Ban đầu** Chờ xếp.
- **Hợp lệ** Chờ xếp, Đã xếp, Đang đấu, Có kết quả, Đã chốt, Đã hủy.
- **Kết thúc** Đã chốt, Đã hủy.
- **Truy vết** BR-017, BR-026; WF-024, WF-025; AC-024, AC-025.
- **Ngoại lệ còn mở** OQ-013.

| Từ | Đến | Kích hoạt và tác nhân | Tiền điều kiện | Kết quả và tác động |
| --- | --- | --- | --- | --- |
| Chờ xếp | Đã xếp | Người vận hành xếp lịch | Không xung đột sân, đội hoặc người | Ghi sân và giờ. BYE không tạo trận sân thực. |
| Đã xếp | Đang đấu | Người có quyền bắt đầu | Đủ đối thủ và lịch hợp lệ | Ghi bắt đầu trận. |
| Đang đấu | Có kết quả | Người có quyền ghi điểm và đội thắng | Kết quả hợp lệ | Đưa đội thắng đi tiếp một lần. |
| Có kết quả | Có kết quả | Người có quyền sửa điểm/kết quả | Không ghi đè trận sau đã đấu | Cập nhật hợp lệ và giữ lịch sử sửa. |
| Có kết quả | Đã chốt | Người có quyền hoàn tất | Kết quả đủ điều kiện chốt | PROPOSED: chốt kết quả và không mở lại qua trạng thái cuối. |
| Chờ xếp, Đã xếp hoặc Đang đấu | Đã hủy | Người có quyền hủy | Quy trình hủy còn theo OQ-013 | PROPOSED: trả suất và xử lý trận phụ thuộc. |

## Lịch sử thay đổi

- 2026-12-06 · 0.1 · Thêm bản nháp vòng đời cho Mission 01.2A.
- 2026-12-06 · 0.2 · Đồng bộ quyết định chính cho Mission 01.2B.
