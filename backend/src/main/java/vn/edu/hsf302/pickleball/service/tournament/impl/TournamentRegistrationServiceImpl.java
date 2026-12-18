package vn.edu.hsf302.pickleball.service.tournament.impl;

import java.util.List;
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
        long partner = partnerId(customerId, request.memberAccountIds());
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
            if (now.isBefore(tournament.getRegistrationStart()) || !now.isBefore(tournament.getRegistrationEnd())) {
                throw ContractException.stateConflict("Hiện ngoài thời gian đăng ký của giải.");
            }
        }
        if (!teams.lockActiveCustomer(Math.min(customerId, partner))
                || !teams.lockActiveCustomer(Math.max(customerId, partner))) {
            throw ContractException.validation("Cả hai thành viên phải là Customer đang hoạt động.");
        }
        if (teams.findRegistration(tournamentId, customerId).isPresent()
                || teams.findRegistration(tournamentId, partner).isPresent()) {
            throw ContractException.stateConflict("Một thành viên đã thuộc đội khác trong giải.");
        }
        if (tournaments.countOccupiedTeamSlots(tournamentId) >= tournament.getMaxTeams()) {
            throw ContractException.stateConflict("Giải đã đủ số đội đăng ký.");
        }
        return teams.insertConfirmed(tournamentId, customerId, partner, teamName);
    }

    /** Lấy đăng ký gắn với Customer đang đăng nhập. */
    @Override
    @Transactional(readOnly = true)
    public TeamRegistrationView readOwnRegistration(Actor actor, long tournamentId) {
        return teams.findRegistration(tournamentId, customerId(actor)).orElseThrow(ContractException::notFound);
    }

    /** Lấy ID Customer từ phiên đã xác thực. */
    private static long customerId(Actor actor) {
        if (actor == null || !"customer".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Customer được đăng ký đội.");
        }
        return actor.accountId();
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
