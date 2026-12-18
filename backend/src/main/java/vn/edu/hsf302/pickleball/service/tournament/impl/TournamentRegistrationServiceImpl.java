package vn.edu.hsf302.pickleball.service.tournament.impl;

import java.util.List;
import java.util.Optional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRequest;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentTeamRepository;
import vn.edu.hsf302.pickleball.service.tournament.TournamentRegistrationService;
import vn.edu.hsf302.pickleball.support.VenueValidation;

@Service
public class TournamentRegistrationServiceImpl implements TournamentRegistrationService {
    private final TournamentRepository tournaments;
    private final TournamentTeamRepository teams;

    /** Khởi tạo service đăng ký đội. */
    public TournamentRegistrationServiceImpl(TournamentRepository tournaments, TournamentTeamRepository teams) {
        this.tournaments = tournaments;
        this.teams = teams;
    }

    /** Kiểm tra và xác nhận đội hợp lệ trong cùng giao dịch. */
    @Override
    @Transactional
    public TeamRegistrationView registerTeam(Actor actor, long tournamentId, TeamRequest request) {
        long customerId = customerId(actor);
        var members = request.members();
        String phone = request.partnerPhone() == null ? null : validatePhone(request.partnerPhone(), "đồng đội");
        if (phone != null && (members != null || request.memberAccountIds() != null)) {
            throw ContractException.validation("Chỉ gửi một cách xác định đồng đội.");
        }
        Long legacyPartner = members == null && phone == null ? partnerId(customerId, request.memberAccountIds()) : null;

        String teamName = request.teamName() == null ? null : request.teamName().strip();
        if (teamName != null && teamName.length() > 160) {
            throw ContractException.validation("Tên đội vượt quá 160 ký tự.");
        }

        var tournament = tournaments.lockForRegistration(tournamentId).orElseThrow(ContractException::notFound);
        if (!"registration_open".equals(tournament.getStatus())) {
            throw ContractException.stateConflict("Giải hiện không nhận đăng ký.");
        }
        if (tournament.getRegistrationStart() != null) {
            var now = teams.nowUtc();
            if (now.isBefore(tournament.getRegistrationStart())) {
                throw ContractException.stateConflict("Giải chưa đến giờ mở đăng ký. Hãy xem mốc mở đăng ký trong thông tin giải.");
            }
            if (!now.isBefore(tournament.getRegistrationEnd())) {
                throw ContractException.stateConflict("Đã qua giờ đóng đăng ký của giải.");
            }
        }
        if (members != null && (request.memberAccountIds() != null || members.size() != 2)) {
            throw ContractException.validation("Nhập thông tin của đúng hai thành viên.");
        }
        var first = members == null ? new Entrant(customerId, null) : resolveMember(members.get(0), 1);
        var second = members != null ? resolveMember(members.get(1), 2)
                : new Entrant(phone == null ? legacyPartner : resolvePartner(customerId, phone), null);
        if (first.id() == second.id()) {
            throw ContractException.validation("Hai thành viên phải có số điện thoại khác nhau.");
        }
        if (!teams.lockActiveCustomer(Math.min(first.id(), second.id()))
                || !teams.lockActiveCustomer(Math.max(first.id(), second.id()))) {
            throw ContractException.validation("Cả hai thành viên phải là Customer đang hoạt động.");
        }
        if (phone != null && resolvePartner(customerId, phone) != second.id()) {
            throw ContractException.validation("Không tìm thấy đồng đội hợp lệ với số điện thoại này.");
        }
        if (teams.findRegistration(tournamentId, first.id()).isPresent()
                || teams.findRegistration(tournamentId, second.id()).isPresent()) {
            throw ContractException.stateConflict("Một thành viên đã thuộc đội khác trong giải.");
        }
        if (tournaments.countOccupiedTeamSlots(tournamentId) >= tournament.getMaxTeams()) {
            throw ContractException.stateConflict("Giải đã đủ " + tournament.getMaxTeams() + " đội. Không còn suất đăng ký.");
        }
        return members == null
                ? teams.insertConfirmed(tournamentId, customerId, second.id(), teamName)
                : teams.insertConfirmed(tournamentId, customerId, first.id(), first.name(),
                        second.id(), second.name(), teamName);
    }

    /** Lấy đăng ký gắn với Customer đang đăng nhập. */
    @Override
    @Transactional(readOnly = true)
    public Optional<TeamRegistrationView> readOwnRegistration(Actor actor, long tournamentId) {
        long id = customerId(actor);
        return teams.findSubmittedRegistration(tournamentId, id)
                .or(() -> teams.findRegistration(tournamentId, id));
    }

    /** Lấy ID Customer từ phiên đã xác thực. */
    private static long customerId(Actor actor) {
        if (actor == null || !"customer".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Customer được đăng ký đội.");
        }
        return actor.accountId();
    }

    private long resolvePartner(long customerId, String phone) {
        long partner = teams.findCustomerIdByPhone(phone).orElseThrow(() ->
                ContractException.validation("Không tìm thấy đồng đội hợp lệ với số điện thoại này."));
        if (partner == customerId) {
            throw ContractException.validation("Số điện thoại đồng đội phải khác số của bạn.");
        }
        return partner;
    }

    private static String validatePhone(String value, String label) {
        String phone = value.replaceAll("\\s+", "");
        if (!phone.matches("(?:0\\d{9}|\\+[1-9]\\d{1,14})")) {
            throw ContractException.validation("Số điện thoại " + label + " không hợp lệ.");
        }
        return phone;
    }

    private record Entrant(long id, String name) {}

    /** Kiểm tra thông tin nhập và tìm hội viên tương ứng. */
    private Entrant resolveMember(TeamRequest.Member member, int position) {
        String name = member == null || member.name() == null ? "" : member.name().strip();
        String phone = member == null || member.phone() == null ? "" : member.phone().replaceAll("\\s+", "");
        if (name.isEmpty() || name.length() > 160) {
            throw ContractException.validation("Nhập họ tên hợp lệ cho thành viên " + position + ".");
        }
        String validatedPhone = validatePhone(phone, "thành viên " + position);
        return new Entrant(teams.findCustomerIdByPhone(validatedPhone).orElseThrow(() ->
                ContractException.validation("Số điện thoại thành viên " + position + " chưa có tài khoản hội viên hoạt động.")), name);
    }

    /** Kiểm tra danh sách đội và lấy ID đồng đội. */
    private static long partnerId(long customerId, List<String> memberIds) {
        if (memberIds == null || memberIds.size() != 2) {
            throw ContractException.validation("Đội phải có đúng hai thành viên.");
        }
        long first = VenueValidation.id(memberIds.get(0));
        long second = VenueValidation.id(memberIds.get(1));
        if (first == second || (first != customerId && second != customerId)) {
            throw ContractException.validation("Đội phải gồm tài khoản của bạn và một Customer khác.");
        }
        return first == customerId ? second : first;
    }
}
