package vn.edu.hsf302.pickleball.service.tournament.impl;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentRequest;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView;
import vn.edu.hsf302.pickleball.entity.tournament.Tournament;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.service.tournament.TournamentService;

@Service
@Transactional(readOnly = true)
public class TournamentServiceImpl implements TournamentService {
    private static final List<String> PUBLISHED =
            List.of("registration_open", "registration_closed", "in_progress", "completed");

    private static final List<String> EDITABLE = List.of("draft", "registration_closed");
    private static final String CANCELLED = "cancelled";

    private final TournamentRepository tournaments;
    private final BranchRepository branches;

    /** Khởi tạo service quản lý giải đấu. */
    public TournamentServiceImpl(TournamentRepository tournaments, BranchRepository branches) {
        this.tournaments = tournaments;
        this.branches = branches;
    }

    /** Lấy danh sách giải của chi nhánh. */
    @Override
    public PageView<TournamentView> listManaged(Actor actor, long branchId, PageQuery page) {
        requireBranchOperator(actor, branchId);
        requireExistingBranch(branchId);
        return pageView(tournaments.findByBranchIdAndStatusNot(branchId, CANCELLED, pageable(page)));
    }

    /** Kiểm tra và lưu cấu hình giải. */
    @Override
    @Transactional
    public TournamentView saveTournament(Actor actor, long branchId, Long id, TournamentRequest request) {
        requireAdmin(actor);
        LocalDateTime start = utc(request.registrationStart());
        LocalDateTime end = utc(request.registrationEnd());
        Integer capacity = request.maxTeams();
        String prize = request.prizeDescription();
        if (capacity == null || capacity < 2) {
            throw ContractException.validation("Giải đấu phải có sức chứa tối thiểu 2 đội.");
        }
        if ((start == null) != (end == null) || (start != null && !start.isBefore(end))) {
            throw ContractException.validation("Cửa sổ đăng ký phải có đủ hai mốc và bắt đầu trước khi kết thúc.");
        }
        if (prize != null && prize.length() > 1000) {
            throw ContractException.validation("Mô tả giải thưởng vượt quá 1000 ký tự.");
        }

        Tournament tournament;
        if (id == null) {
            requireExistingBranch(branchId);
            tournament = new Tournament(branchId, actor.accountId());
        } else {
            tournament = lockTournament(branchId, id);
            requireEditable(tournament);
            if ("registration_closed".equals(tournament.getStatus()) && capacity < tournament.getMaxTeams()
                    && capacity < tournaments.countOccupiedTeamSlots(id)) {
                throw ContractException.stateConflict("Số đội tối đa không thể thấp hơn số đội đang giữ suất.");
            }
        }
        var now = LocalDateTime.now(ZoneOffset.UTC);
        if (start != null && ((!start.equals(tournament.getRegistrationStart()) && !start.isAfter(now))
                || (!end.equals(tournament.getRegistrationEnd()) && !end.isAfter(now)))) {
            throw ContractException.validation("Mốc đăng ký mới phải sau thời điểm hiện tại.");
        }
        tournament.configure(start, end, capacity, prize);
        return view(tournaments.save(tournament));
    }

    /** Xóa mềm giải nháp hoặc giải đã đóng đăng ký. */
    @Override
    @Transactional
    public void deleteTournament(Actor actor, long branchId, long id) {
        requireAdmin(actor);
        Tournament tournament = lockTournament(branchId, id);
        if (CANCELLED.equals(tournament.getStatus())) {
            return;
        }
        requireEditable(tournament);
        tournament.cancel();
    }

    /** Mở đăng ký khi công bố giải. */
    @Override
    @Transactional
    public TournamentView publishTournament(Actor actor, long branchId, long id) {
        requireAdmin(actor);
        Tournament tournament = lockTournament(branchId, id);
        if ("registration_open".equals(tournament.getStatus())) {
            return view(tournament);
        }
        requireStatus(tournament, "draft");
        if (tournament.getMaxTeams() < 2) {
            throw ContractException.validation("Chỉnh sức chứa lên tối thiểu 2 đội trước khi công bố giải.");
        }
        if (tournament.getRegistrationEnd() != null
                && !tournament.getRegistrationEnd().isAfter(LocalDateTime.now(ZoneOffset.UTC))) {
            throw ContractException.validation("Đã hết hạn đăng ký. Hãy cập nhật thời gian trước khi công bố.");
        }
        tournament.openRegistration();
        return view(tournament);
    }

    /** Lấy chi tiết giải cho người vận hành. */
    @Override
    public TournamentView readManaged(Actor actor, long branchId, long id) {
        requireBranchOperator(actor, branchId);
        return tournaments.findByIdAndBranchIdAndStatusNot(id, branchId, CANCELLED)
                .map(TournamentServiceImpl::view).orElseThrow(ContractException::notFound);
    }

    /** Chuyển giải sang trạng thái đóng đăng ký. */
    @Override
    @Transactional
    public TournamentView closeRegistration(Actor actor, long branchId, long id) {
        requireBranchOperator(actor, branchId);
        Tournament tournament = lockTournament(branchId, id);
        if ("registration_closed".equals(tournament.getStatus())) {
            return view(tournament);
        }
        requireStatus(tournament, "registration_open");
        tournament.closeRegistration();
        return view(tournament);
    }

    /** Lấy danh sách giải đã công bố. */
    @Override
    public PageView<TournamentView> listPublished(Actor actor, PageQuery page) {
        requireAuthenticated(actor);
        return pageView(tournaments.findByStatusIn(PUBLISHED, pageable(page)));
    }

    /** Lấy chi tiết giải đã công bố. */
    @Override
    public TournamentView readPublished(Actor actor, long id) {
        requireAuthenticated(actor);
        return tournaments.findByIdAndStatusIn(id, PUBLISHED)
                .map(TournamentServiceImpl::view).orElseThrow(ContractException::notFound);
    }

    /** Lấy và khóa bản ghi giải để cập nhật. */
    private Tournament lockTournament(long branchId, long id) {
        return tournaments.findForUpdate(id, branchId).orElseThrow(ContractException::notFound);
    }

    /** Kiểm tra chi nhánh tồn tại. */
    private void requireExistingBranch(long branchId) {
        if (!branches.existsById(branchId)) {
            throw ContractException.notFound();
        }
    }

    /** Kiểm tra giải đang ở trạng thái cho phép sửa hoặc xóa. */
    private static void requireEditable(Tournament tournament) {
        if (!EDITABLE.contains(tournament.getStatus())) {
            throw ContractException.stateConflict("Chỉ được sửa hoặc xóa giải nháp và giải đã đóng đăng ký.");
        }
    }

    /** Kiểm tra giải đang ở trạng thái yêu cầu. */
    private static void requireStatus(Tournament tournament, String expected) {
        if (!expected.equals(tournament.getStatus())) {
            throw ContractException.stateConflict("Trạng thái hiện tại của giải không cho phép thao tác này.");
        }
    }

    /** Kiểm tra người gọi đã đăng nhập. */
    private static void requireAuthenticated(Actor actor) {
        if (actor == null) {
            throw new AccessDeniedException("Yêu cầu đăng nhập.");
        }
    }

    /** Kiểm tra quyền Admin. */
    private static void requireAdmin(Actor actor) {
        requireAuthenticated(actor);
        if (!"admin".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Admin được quản lý cấu hình giải.");
        }
    }

    /** Kiểm tra quyền vận hành giải tại chi nhánh. */
    private static void requireBranchOperator(Actor actor, long branchId) {
        requireAuthenticated(actor);
        boolean staffInBranch = "staff".equals(actor.role()) && Objects.equals(actor.staffBranchId(), branchId);
        if (!"admin".equals(actor.role()) && !staffInBranch) {
            throw new AccessDeniedException("Bạn không có quyền vận hành giải tại chi nhánh này.");
        }
    }

    /** Chuyển yêu cầu phân trang sang truy vấn Spring Data. */
    private static PageRequest pageable(PageQuery page) {
        return PageRequest.of(page.page(), page.size(), Sort.by(Sort.Direction.DESC, "id"));
    }

    /** Chuyển trang entity sang trang DTO. */
    private static PageView<TournamentView> pageView(Page<Tournament> page) {
        return new PageView<>(page.map(TournamentServiceImpl::view).getContent(),
                page.getNumber(), page.getSize(), page.getTotalElements());
    }

    /** Ánh xạ entity giải đấu sang DTO. */
    private static TournamentView view(Tournament tournament) {
        return new TournamentView(tournament.getId().toString(), Long.toString(tournament.getBranchId()),
                tournament.getStatus(), tournament.getMaxTeams(), instant(tournament.getRegistrationStart()),
                instant(tournament.getRegistrationEnd()), tournament.getPrizeDescription(), List.of());
    }

    /** Chuyển thời điểm sang giờ UTC theo định dạng lưu trữ. */
    private static LocalDateTime utc(Instant value) {
        return value == null ? null : LocalDateTime.ofInstant(value.truncatedTo(ChronoUnit.MILLIS), ZoneOffset.UTC);
    }

    /** Chuyển thời điểm UTC đã lưu sang Instant. */
    private static Instant instant(LocalDateTime value) {
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }
}
