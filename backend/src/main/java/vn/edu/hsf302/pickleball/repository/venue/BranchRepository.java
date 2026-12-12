package vn.edu.hsf302.pickleball.repository.venue;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.hsf302.pickleball.entity.venue.Branch;

public interface BranchRepository extends JpaRepository<Branch, Long> {
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select b from Branch b where b.id = :id")
    Optional<Branch> findForAssignment(@Param("id") Long id);
}
