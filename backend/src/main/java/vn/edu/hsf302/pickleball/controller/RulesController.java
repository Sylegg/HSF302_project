package vn.edu.hsf302.pickleball.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
public class RulesController {
    static final RulesView RULES = new RulesView(
            "https://usapickleball.org/docs/rules/USAP-Official-Rulebook.pdf",
            "2026",
            new RulesContent(
                    List.of(
                            "Theo cách tính điểm chuẩn, đội giao bóng ghi điểm khi thắng pha bóng.",
                            "Sau cú giao và cú trả giao, bóng phải nảy một lần ở mỗi bên sân.",
                            "Khi volley, tránh chạm Kitchen và vạch Kitchen, cả trong lúc đánh lẫn do đà sau cú đánh.",
                            "Khi đánh đôi, hô điểm đội giao, điểm đội đỡ rồi đến số thứ tự người giao."),
                    List.of(
                            new Section("diagram", "1. Sân tiêu chuẩn",
                                    List.of(
                                            "Sân đánh đơn và đánh đôi cùng rộng 6,10 m, dài 13,41 m. Lưới cao khoảng 91,4 cm ở hai biên và 86,4 cm ở giữa.",
                                            "Mỗi bên lưới có hai ô giao bóng và vùng cấm volley sâu khoảng 2,13 m. Chọn một vùng trên sơ đồ để xem cách sử dụng."),
                                    List.of()),
                            new Section("scoring", "2. Cách ghi và hô điểm",
                                    List.of(
                                            "Theo cách tính điểm chuẩn (side-out), đội giao nhận một điểm khi thắng pha bóng. Đội đỡ thắng pha thì chuyển lượt giao theo thứ tự. Một ván thường chơi đến 11 điểm và phải hơn ít nhất 2 điểm.",
                                            "Khi đánh đôi, người đang giao đổi sang ô bên kia sau mỗi điểm đội mình ghi được. Sau khi người giao thứ nhất mất lượt, đồng đội giao tiếp. Ngoại lệ là lượt giao mở màn của ván, khi đội giao trước chỉ có một người được giao."),
                                    List.of(
                                            new RuleNote("Ví dụ hô 4–2–2", "Đội giao có 4 điểm, đội đỡ có 2 điểm và người giao đang ở lượt thứ hai."),
                                            new RuleNote("Mở ván đánh đôi", "Hô 0–0–2. Trong đánh đơn chỉ hô điểm người giao, rồi điểm người đỡ."))),
                            new Section("serve", "3. Giao bóng và quy tắc hai lần nảy",
                                    List.of(
                                            "Đứng sau vạch cuối sân và giao chéo sang ô đối diện. Khi vợt chạm bóng, ít nhất một chân phải chạm đất sau vạch. Chân không được chạm sân, vạch cuối sân hoặc ra ngoài hai đường giới hạn kéo dài của khu vực giao.",
                                            "Có thể giao khi bóng còn trên không bằng động tác vung tay từ dưới lên, đầu vợt không cao hơn cổ tay và điểm chạm bóng không cao hơn thắt lưng. Cũng có thể thả bóng tự nhiên, để bóng nảy rồi đánh.",
                                            "Bên đỡ để cú giao nảy trước khi đánh trả. Bên giao cũng để cú trả nảy trước khi đánh tiếp. Từ đó hai bên có thể volley nếu tuân thủ giới hạn Kitchen."),
                                    List.of()),
                            new Section("kitchen", "4. Vùng cấm volley (Kitchen)",
                                    List.of(
                                            "Kitchen gồm cả vạch giới hạn. Có thể đứng trong vùng này để đánh bóng đã nảy. Khi volley, người chơi và vật đang tiếp xúc với họ phải tránh chạm vùng này.",
                                            "Nếu đà sau cú volley đưa người chơi hoặc vật đang tiếp xúc với họ chạm Kitchen, vẫn tính lỗi dù pha bóng đã kết thúc. Sau khi chạm Kitchen, phải đặt cả hai chân xuống ngoài vùng trước khi volley."),
                                    List.of()),
                            new Section("faults", "5. Các lỗi thường gặp",
                                    List.of(),
                                    List.of(
                                            new RuleNote("Volley quá sớm", "Đánh bóng trước khi đủ một lần nảy ở mỗi bên sân sau cú giao."),
                                            new RuleNote("Giao bóng ngắn", "Bóng giao rơi vào Kitchen hoặc chạm vạch Kitchen của bên đỡ."),
                                            new RuleNote("Lỗi chân khi giao", "Chân chạm vạch cuối sân khi vợt tiếp xúc bóng."),
                                            new RuleNote("Bóng ra ngoài", "Bóng rơi ngoài vùng hợp lệ. Bóng chạm vạch được tính trong sân, trừ vạch Kitchen khi giao.")))),
                    Map.of(
                            "kitchen", new RuleNote("Kitchen · 2,13 m mỗi bên lưới", "Được bước vào để đánh bóng đã nảy. Cả vạch Kitchen và đà sau cú volley đều tính khi xét lỗi."),
                            "service_even", new RuleNote("Ô giao bên phải (ô chẵn)", "Khi đánh đơn, giao từ bên phải nếu điểm người giao là chẵn. Trong đánh đôi, người mở giao của đội ở ô phải khi điểm đội chẵn và ô trái khi điểm đội lẻ."),
                            "service_odd", new RuleNote("Ô giao bên trái (ô lẻ)", "Khi đánh đơn, giao từ bên trái nếu điểm người giao là lẻ. Cú giao hướng chéo đến ô đối diện."),
                            "baseline", new RuleNote("Vạch cuối sân", "Khi đánh cú giao, ít nhất một chân chạm đất sau vạch. Không được giẫm lên vạch hoặc chạm trong sân tại thời điểm đánh."))));

    @GetMapping(path = "/api/v1/rules", produces = MediaType.APPLICATION_JSON_VALUE)
    RulesView rules() {
        return RULES;
    }

    record RulesView(String source, String edition, RulesContent content) {}
    record RulesContent(List<String> highlights, List<Section> sections, Map<String, RuleNote> courtZones) {}
    record Section(String id, String title, List<String> paragraphs, List<RuleNote> notes) {}
    record RuleNote(String title, String detail) {}
}
