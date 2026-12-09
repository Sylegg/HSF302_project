package vn.edu.hsf302.pickleball.loyalty.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.hsf302.pickleball.loyalty.entity.VoucherOffer;
import vn.edu.hsf302.pickleball.loyalty.entity.enums.OfferStatus;

public interface VoucherOfferRepository extends JpaRepository<VoucherOffer, Long> {

    // Các ưu đãi đang mở cho khách đổi điểm
    List<VoucherOffer> findByOfferStatus(OfferStatus offerStatus);
}