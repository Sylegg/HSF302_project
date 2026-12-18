package vn.edu.hsf302.pickleball.service.ai;

import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatRequest;
import org.springframework.stereotype.Service;
import vn.edu.hsf302.pickleball.controller.ai.AiChatApi.ChatResponse;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.service.CoachQuoteReader;
import vn.edu.hsf302.pickleball.service.VenueConfigurationService;
import vn.edu.hsf302.pickleball.service.VenueOperationsService;
import vn.edu.hsf302.pickleball.service.coach.Coaches;
import vn.edu.hsf302.pickleball.support.CourtLineDataReader.BranchInfo;
import static vn.edu.hsf302.pickleball.service.ai.AiChatService.formatPrice;
import static vn.edu.hsf302.pickleball.service.ai.AiChatService.normalize;

/** Public booking queries stay local and never reserve a court or a coach. */
@Service
public class ChatAvailability {
    private static final Actor GUEST = new Actor(0L, "customer", null);
    private static final Pattern DATE = Pattern.compile("(?<!\\d)(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?(?![/\\d])");
    private static final Pattern RANGE = Pattern.compile(
            "(?<![\\d/])(\\d{1,2})(?:[:h](\\d{2})?| gio)?\\s*(?:[-–—]|den|toi)\\s*(\\d{1,2})(?:[:h](\\d{2})?| gio)?(?![\\d/])");
    private static final List<String> NEXT = List.of("Giá sân & sân trống?", "HLV nào còn trống?");
    private final VenueConfigurationService config;
    private final VenueOperationsService venues;
    private final Coaches coaches;
    private final CoachQuoteReader schedule;

    public ChatAvailability(VenueConfigurationService config, VenueOperationsService venues,
                            Coaches coaches, CoachQuoteReader schedule) {
        this.config = config;
        this.venues = venues;
        this.coaches = coaches;
        this.schedule = schedule;
    }

    private static final String PROMPT = "Chọn chi nhánh, ngày và giờ. Bạn có thể nhập khung giờ khác.";

    private static boolean asksCoach(String text) {
        return text.contains("hlv") || text.contains("huan luyen vien");
    }

    private static List<BranchInfo> matching(String text, List<BranchInfo> branches) {
        String words = " " + text.replaceAll("[^a-z0-9]+", " ") + " ";
        return branches.stream().filter(b -> words.contains(" " + normalize(b.name())
                .replaceFirst("^chi nhanh ", "").replaceAll("[^a-z0-9]+", " ").trim() + " ")).toList();
    }

    ChatResponse lookup(ChatRequest request, List<BranchInfo> branches) {
        String text = normalize(request.message());
        boolean coach = asksCoach(text);
        var history = request.history();
        if (history != null && history.size() >= 2) {
            var last = history.getLast();
            var previous = history.get(history.size() - 2);
            if (last != null && previous != null && "assistant".equals(last.role()) && "user".equals(previous.role())) {
                if (PROMPT.equals(last.content()) && RANGE.matcher(text).find()) {
                    String prior = normalize(previous.content());
                    if (matching(text, branches).isEmpty() && matching(prior, branches).size() == 1) {
                        text += " " + normalize(matching(prior, branches).getFirst().name());
                    }
                    coach |= asksCoach(prior);
                    text = "san " + text;
                } else if (coach && !RANGE.matcher(text).find() && !DATE.matcher(text).find()
                        && !text.contains("mai") && !text.contains("hom nay") && matching(text, branches).isEmpty()) {
                    var header = normalize(last.content().lines().findFirst().orElse(""));
                    if (header.contains(" · ") && RANGE.matcher(header).find()) text += " " + header;
                }
            }
        }
        var range = RANGE.matcher(text);
        boolean timed = range.find();
        if (!coach && !(text.contains("san") && (timed || text.contains("trong")
                || text.contains("gia san") || text.contains("gia thue san") || text.contains("bao nhieu")
                || text.contains("con san") || text.contains("san con") || text.contains("san gia")))) return null;
        if (branches.isEmpty()) return reply("Chưa có chi nhánh hoạt động.", List.of());
        var found = matching(text, branches);
        String topic = coach ? "HLV" : "Giá sân";
        var day = DATE.matcher(text);
        boolean dated = day.find();
        String when = dated ? day.group() : text.contains("hom nay") ? "hôm nay" : text.matches("(?s).*\\bmai\\b.*") ? "ngày mai" : "";
        if (found.size() != 1 || !timed || when.isEmpty()) {
            var options = (found.isEmpty() ? branches : found).stream().limit(5)
                    .map(b -> topic + " " + b.name() + " " + (when.isEmpty() ? "ngày mai" : when)
                            + " " + (timed ? range.group() : "08:00–09:00")).toList();
            return reply(PROMPT, options);
        }
        var branch = found.getFirst();
        try {
            var today = LocalDate.now(VenueSlot.ZONE);
            var date = dated ? LocalDate.of(day.group(3) == null ? today.getYear() : Integer.parseInt(day.group(3)),
                    Integer.parseInt(day.group(2)), Integer.parseInt(day.group(1)))
                    : when.equals("hôm nay") ? today : today.plusDays(1);
            var start = time(range.group(1), range.group(2));
            var end = time(range.group(3), range.group(4));
            var slot = new VenueSlot(date.atTime(start), date.atTime(end));
            var lines = new ArrayList<String>();
            lines.add(branch.name() + " · " + date.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) + " · " + start + "–" + end);
            var types = config.courtTypes(branch.id(), new PageQuery(0, 10));
            if (types.items().isEmpty()) return reply("Chi nhánh chưa có sân hoạt động.", NEXT);
            boolean bookable = false;
            for (var type : types.items()) {
                try {
                    var result = venues.availability(GUEST, branch.id(), Long.parseLong(type.courtTypeId()), slot, 1, null, null, null);
                    bookable |= result.available();
                    lines.add(type.name() + (result.available()
                            ? ": còn " + result.availableCourtCount() + " sân · " + formatPrice(new BigDecimal(result.quote().total())) + "/sân"
                            : ": hết sân"));
                } catch (ContractException e) {
                    if (!"STATE_CONFLICT".equals(e.code())) throw e;
                    lines.add(type.name() + ": chưa xác định được giá");
                }
            }
            if (types.totalItems() > types.items().size()) lines.add("Xem thêm loại sân ở trang Đặt sân.");
            if (coach && bookable) {
                var staff = coaches.options(branch.id());
                int count = 0;
                for (var person : staff.stream().limit(30).toList()) {
                    var quote = schedule.quote(branch.id(), Long.parseLong(person.coachId()), slot);
                    if (!quote.available()) continue;
                    lines.add("HLV " + person.name() + ": " + formatPrice(quote.fee()) + " cho cả buổi");
                    if (++count == 5) break;
                }
                if (count == 5 || staff.size() > 30) lines.add("Xem danh sách đầy đủ ở trang Đặt sân.");
                else if (count == 0) lines.add("Không có HLV rảnh suốt khung giờ này.");
            } else if (coach) lines.add("Chưa có sân đặt được để thuê HLV.");
            return reply(String.join("\n", lines), coach ? NEXT : List.of("HLV " + lines.getFirst()));
        } catch (DateTimeException invalid) {
            return reply("Ngày hoặc giờ không hợp lệ. Ví dụ: Thủ Đức ngày mai 08:00–09:00.", NEXT);
        } catch (ContractException error) {
            return reply("VALIDATION_FAILED".equals(error.code()) ? error.getMessage()
                    : "Chưa tra được lịch. Vui lòng thử lại trên trang Đặt sân.", NEXT);
        }
    }

    private static LocalTime time(String hour, String minute) {
        return LocalTime.of(Integer.parseInt(hour), minute == null ? 0 : Integer.parseInt(minute));
    }

    private static ChatResponse reply(String text, List<String> suggestions) {
        return new ChatResponse(text, "courtline", suggestions);
    }
}
