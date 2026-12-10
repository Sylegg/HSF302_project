package vn.edu.hsf302.pickleball.repository.loyalty;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.entity.loyalty.OfferStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherOffer;

public interface VoucherOfferRepository extends JpaRepository<VoucherOffer, Long> {
    Page<VoucherOffer> findByStatus(OfferStatus status, Pageable pageable);
}
