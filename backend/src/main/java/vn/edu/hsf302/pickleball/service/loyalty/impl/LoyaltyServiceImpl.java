package vn.edu.hsf302.pickleball.service.loyalty.impl;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.LedgerEntry;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.LoyaltyView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.RedeemRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferRequest;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherOfferView;
import vn.edu.hsf302.pickleball.dto.loyalty.LoyaltyApi.VoucherView;
import vn.edu.hsf302.pickleball.entity.loyalty.OfferStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.PointTransaction;
import vn.edu.hsf302.pickleball.entity.loyalty.UsageStatus;
import vn.edu.hsf302.pickleball.entity.loyalty.Voucher;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherOffer;
import vn.edu.hsf302.pickleball.entity.loyalty.VoucherUsage;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.loyalty.LoyaltyStore;
import vn.edu.hsf302.pickleball.repository.loyalty.PointTransactionRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherOfferRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherRepository;
import vn.edu.hsf302.pickleball.repository.loyalty.VoucherUsageRepository;
import vn.edu.hsf302.pickleball.service.loyalty.LoyaltyService;
import vn.edu.hsf302.pickleball.support.VenueValidation;

@Service
@Transactional(readOnly = true)
public class LoyaltyServiceImpl implements LoyaltyService {
    /** Approved default validity (DEC-023); the PDM has no per-offer validity column yet. */
    static final Duration VOUCHER_VALIDITY = Duration.ofDays(30);

    private static final int TITLE_MAX = 160;
    private static final List<UsageStatus> EFFECTIVE = List.of(UsageStatus.HELD, UsageStatus.USED);

    private final VoucherOfferRepository offers;
    private final PointTransactionRepository points;
    private final VoucherRepository vouchers;
    private final VoucherUsageRepository usages;
    private final LoyaltyStore store;

    public LoyaltyServiceImpl(VoucherOfferRepository offers, PointTransactionRepository points,
                              VoucherRepository vouchers, VoucherUsageRepository usages, LoyaltyStore store) {
        this.offers = offers;
        this.points = points;
        this.vouchers = vouchers;
        this.usages = usages;
        this.store = store;
    }

    @Override
    public LoyaltyView readLoyalty(Actor actor) {
        requireCustomer(actor);
        long customerId = actor.accountId();
        Instant now = store.nowUtc();
        var ledger = points.findByCustomerAccountIdOrderByRecordedAtDescIdDesc(customerId).stream()
                .map(entry -> new LedgerEntry(entry.getId().toString(), entry.getKind().code(),
                        entry.getPointDelta(), entry.getRecordedAt()))
                .toList();
        List<Voucher> owned = vouchers.findByCustomerAccountIdOrderByIssuedAtDescIdDesc(customerId);
        Map<Long, UsageStatus> effective = effectiveUsages(owned.stream().map(Voucher::getId).toList());
        var views = owned.stream().map(voucher -> view(voucher, effective.get(voucher.getId()), now)).toList();
        return new LoyaltyView(points.sumBalance(customerId), ledger, views);
    }

    @Override
    public PageView<VoucherOfferView> listActiveOffers(Actor actor, PageQuery page) {
        requireCustomer(actor);
        return publicOffers(page);
    }

    @Override
    public PageView<VoucherOfferView> publicOffers(PageQuery page) {
        return pageView(offers.findByStatus(OfferStatus.ACTIVE, pageable(page)));
    }

    @Override
    public PageView<VoucherOfferView> listOffers(Actor actor, PageQuery page) {
        requireAdmin(actor);
        return pageView(offers.findAll(pageable(page)));
    }

    @Override
    @Transactional
    public VoucherOfferView saveOffer(Actor actor, Long voucherOfferId, VoucherOfferRequest request) {
        requireAdmin(actor);
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung ưu đãi.");
        String title = VenueValidation.text(request.title(), TITLE_MAX);
        Integer pointsCost = request.pointsCost();
        if (pointsCost == null || pointsCost <= 0) {
            throw ContractException.validation("Số điểm đổi phải là số nguyên dương.");
        }
        BigDecimal discount = money(request.discountAmount(), "Giá trị giảm");
        BigDecimal minOrder = money(request.minOrderAmount(), "Giá trị đơn tối thiểu");
        if (request.active() == null) throw ContractException.validation("Cần chọn trạng thái mở hoặc đóng ưu đãi.");

        VoucherOffer offer;
        if (voucherOfferId == null) {
            offer = offers.save(new VoucherOffer(title, pointsCost, discount, minOrder, request.active()));
        } else {
            offer = offers.findById(voucherOfferId).orElseThrow(ContractException::notFound);
            offer.configure(title, pointsCost, discount, minOrder, request.active());
        }
        return view(offer);
    }

    /**
     * Lock order: customer Account, then the idempotency lookup before any balance or offer check, so a retry with
     * the same UUID returns the stored voucher even after the offer changed or the voucher was used or expired.
     * Point deduction and voucher issue share one transaction (AC-012).
     */
    @Override
    @Transactional
    public Redemption redeem(Actor actor, RedeemRequest request) {
        requireCustomer(actor);
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu đổi điểm.");
        UUID requestId = uuid(request.redemptionRequestId());
        long offerId = VenueValidation.id(request.voucherOfferId());
        long customerId = actor.accountId();
        if (!store.lockActiveCustomer(customerId)) {
            throw new AccessDeniedException("Tài khoản Customer không còn hoạt động.");
        }

        var previous = vouchers.findByCustomerAccountIdAndRedemptionRequestId(customerId, requestId.toString());
        if (previous.isPresent()) {
            Voucher voucher = previous.get();
            if (voucher.getVoucherOfferId() != offerId) throw ContractException.idempotencyConflict();
            UsageStatus usage = effectiveUsages(List.of(voucher.getId())).get(voucher.getId());
            return new Redemption(view(voucher, usage, store.nowUtc()), false);
        }

        VoucherOffer offer = offers.findById(offerId).orElseThrow(ContractException::notFound);
        if (!offer.isActive()) throw ContractException.validation("Ưu đãi đã ngừng áp dụng.");
        if (points.sumBalance(customerId) < offer.getPointsRequired()) {
            throw ContractException.validation("Số điểm hiện có không đủ để đổi ưu đãi này.");
        }

        Instant now = store.nowUtc();
        PointTransaction spent = points.save(PointTransaction.redemption(customerId, offer.getPointsRequired(), now));
        Voucher voucher = vouchers.save(new Voucher(customerId, offerId, spent.getId(), requestId, now,
                now.plus(VOUCHER_VALIDITY), offer.getDiscountAmount()));
        return new Redemption(view(voucher, null, now), true);
    }

    private Map<Long, UsageStatus> effectiveUsages(List<Long> voucherIds) {
        if (voucherIds.isEmpty()) return Map.of();
        return usages.findByVoucherIdInAndStatusIn(voucherIds, EFFECTIVE).stream()
                .collect(Collectors.toMap(VoucherUsage::getVoucherId, VoucherUsage::getStatus, (first, second) -> first));
    }

    /** Derived status (PROPOSED): expired wins, then the effective usage, otherwise available. */
    static String status(Voucher voucher, UsageStatus effectiveUsage, Instant now) {
        if (voucher.isExpired(now)) return "expired";
        return effectiveUsage == null ? "available" : effectiveUsage.code();
    }

    private static VoucherView view(Voucher voucher, UsageStatus effectiveUsage, Instant now) {
        return new VoucherView(voucher.getId().toString(), Long.toString(voucher.getVoucherOfferId()),
                voucher.getDiscountSnapshot().toPlainString(), voucher.getExpiresAt(),
                status(voucher, effectiveUsage, now));
    }

    private static VoucherOfferView view(VoucherOffer offer) {
        return new VoucherOfferView(offer.getId().toString(), offer.getTitle(), offer.getPointsRequired(),
                offer.getDiscountAmount().toPlainString(), offer.getMinOrderAmount().toPlainString(), offer.isActive());
    }

    private static PageView<VoucherOfferView> pageView(Page<VoucherOffer> page) {
        return new PageView<>(page.map(LoyaltyServiceImpl::view).getContent(), page.getNumber(), page.getSize(),
                page.getTotalElements());
    }

    private static PageRequest pageable(PageQuery page) {
        return PageRequest.of(page.page(), page.size(), Sort.by(Sort.Direction.DESC, "id"));
    }

    private static UUID uuid(String value) {
        if (value != null && value.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")) {
            return UUID.fromString(value);
        }
        throw ContractException.invalidRequest("redemptionRequestId phải là UUID.");
    }

    private static BigDecimal money(String value, String field) {
        if (value == null || !value.matches("[0-9]{1,15}(\\.[0-9]{1,4})?")) {
            throw ContractException.validation(field + " phải là chuỗi thập phân không âm theo DECIMAL(19,4).");
        }
        return new BigDecimal(value);
    }

    private static void requireCustomer(Actor actor) {
        if (actor == null || !"customer".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Customer được dùng điểm và voucher.");
        }
    }

    private static void requireAdmin(Actor actor) {
        if (actor == null || !"admin".equals(actor.role())) {
            throw new AccessDeniedException("Chỉ Admin được quản lý ưu đãi.");
        }
    }
}
