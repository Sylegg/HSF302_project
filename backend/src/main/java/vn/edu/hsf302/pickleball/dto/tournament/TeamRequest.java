package vn.edu.hsf302.pickleball.dto.tournament;

import java.util.List;

public record TeamRequest(String teamName, List<String> memberAccountIds, List<Member> members, String partnerPhone) {
    /** Tạo yêu cầu theo hợp đồng mã thành viên cũ. */
    public TeamRequest(String teamName, List<String> memberAccountIds) {
        this(teamName, memberAccountIds, null, null);
    }

    public TeamRequest(String teamName, List<String> memberAccountIds, List<Member> members) {
        this(teamName, memberAccountIds, members, null);
    }

    public record Member(String name, String phone) {}
}
