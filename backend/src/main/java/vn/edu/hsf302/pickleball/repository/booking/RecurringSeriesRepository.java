package vn.edu.hsf302.pickleball.repository.booking;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.booking.RecurringSeries;

public interface RecurringSeriesRepository extends JpaRepository<RecurringSeries, Long> {
    @Query(value = "SELECT * FROM dbo.recurring_series WITH (UPDLOCK, HOLDLOCK) WHERE series_id = :id", nativeQuery = true)
    Optional<RecurringSeries> findByIdForUpdate(@Param("id") long id);

    Page<RecurringSeries> findByRequestedByAccountId(Long accountId, Pageable pageable);

    Page<RecurringSeries> findByBranchId(long branchId, Pageable pageable);

    List<RecurringSeries> findByRequestedByAccountIdOrderByIdDesc(Long accountId);
}
