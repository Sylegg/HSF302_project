package vn.edu.hsf302.pickleball.repository.tournament;

import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.tournament.Tournament;

public interface TournamentRepository extends JpaRepository<Tournament, Long> {
    /** Lấy danh sách giải theo chi nhánh. */
    Page<Tournament> findByBranchId(long branchId, Pageable pageable);
    /** Lấy danh sách giải theo trạng thái. */
    Page<Tournament> findByStatusIn(Collection<String> statuses, Pageable pageable);
    /** Tìm giải theo ID và chi nhánh. */
    Optional<Tournament> findByIdAndBranchId(long id, long branchId);
    /** Tìm giải theo ID và các trạng thái được phép. */
    Optional<Tournament> findByIdAndStatusIn(long id, Collection<String> statuses);

    /** Khóa bản ghi giải của chi nhánh để cập nhật. */
    @Query(value = """
            SELECT * FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
            WHERE tournament_id = :id AND branch_id = :branchId
            """, nativeQuery = true)
    Optional<Tournament> findForUpdate(@Param("id") long id, @Param("branchId") long branchId);
}
