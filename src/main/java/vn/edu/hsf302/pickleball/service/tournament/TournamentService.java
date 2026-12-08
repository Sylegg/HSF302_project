package vn.edu.hsf302.pickleball.service.tournament;

import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentRequest;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentView;

public interface TournamentService {
    /** Liệt kê giải trong phạm vi quản lý của chi nhánh. */
    PageView<TournamentView> listManaged(Actor actor, long branchId, PageQuery page);
    /** Tạo hoặc cập nhật cấu hình giải. */
    TournamentView saveTournament(Actor actor, long branchId, Long id, TournamentRequest request);
    /** Xóa giải khỏi danh sách quản lý và công khai. */
    void deleteTournament(Actor actor, long branchId, long id);
    /** Công bố giải và mở đăng ký. */
    TournamentView publishTournament(Actor actor, long branchId, long id);
    /** Xem chi tiết giải trong phạm vi quản lý. */
    TournamentView readManaged(Actor actor, long branchId, long id);
    /** Đóng đăng ký giải. */
    TournamentView closeRegistration(Actor actor, long branchId, long id);
    /** Liệt kê giải đã công bố. */
    PageView<TournamentView> listPublished(Actor actor, PageQuery page);
    /** Xem chi tiết giải đã công bố. */
    TournamentView readPublished(Actor actor, long id);
}
