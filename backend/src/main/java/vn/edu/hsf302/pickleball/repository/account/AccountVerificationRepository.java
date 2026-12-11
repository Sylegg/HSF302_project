package vn.edu.hsf302.pickleball.repository.account;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.account.AccountVerification;

public interface AccountVerificationRepository extends JpaRepository<AccountVerification, Long> {
    Optional<AccountVerification> findTopByTargetEmailAndPurposeAndConsumedAtIsNullOrderByIssuedAtDesc(
            String targetEmail, String purpose);
    Optional<AccountVerification> findTopByTargetEmailAndPurposeOrderByIssuedAtDesc(String targetEmail, String purpose);
}