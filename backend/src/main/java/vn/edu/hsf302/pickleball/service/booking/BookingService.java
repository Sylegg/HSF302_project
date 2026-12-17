package vn.edu.hsf302.pickleball.service.booking;

import static vn.edu.hsf302.pickleball.support.VenueValidation.requireOperator;
import static vn.edu.hsf302.pickleball.support.VenueValidation.scope;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.BookingRequestPayload;
import vn.edu.hsf302.pickleball.dto.PageQuery;
import vn.edu.hsf302.pickleball.dto.PageView;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.entity.booking.BookingEvents;
import vn.edu.hsf302.pickleball.entity.booking.BookingHistory;
import vn.edu.hsf302.pickleball.entity.booking.BookingPriceBlock;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;
import vn.edu.hsf302.pickleball.entity.booking.CollectionMode;
import vn.edu.hsf302.pickleball.entity.booking.IllegalStateTransitionException;
import vn.edu.hsf302.pickleball.entity.booking.SourceKind;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingPriceBlockRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingRepository;
import vn.edu.hsf302.pickleball.repository.booking.RecurringOccurrenceRepository;
import vn.edu.hsf302.pickleball.service.BookingRequestGuard;
import vn.edu.hsf302.pickleball.service.CourtSchedule;
import vn.edu.hsf302.pickleball.service.Pricing;
import vn.edu.hsf302.pickleball.service.booking.port.CollectionLedgerPort;
import vn.edu.hsf302.pickleball.service.booking.port.LoyaltyEventPort;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.coach.CoachSchedule;
import vn.edu.hsf302.pickleball.service.booking.port.RefundPort;
import vn.edu.hsf302.pickleball.support.BookingValidation;

/**
 * UC-009..UC-016: one-off bookings, walk-ins, cancellation, reschedule, check-in/out, no-show and court
 * replacement.
 *
 * <p>Every write is one READ COMMITTED transaction that locks in the global order
 * Branch → Court → Booking → Order (CourtSchedule.lock takes Branch and Courts). Time decisions use the
 * database clock captured by that lock, never the JVM clock. Intervals are half open [start, end).
 * Every status change appends a booking_history row; any failure rolls the whole use case back.</p>
 *
 * <p>Errors: 400 malformed input, 403 wrong role, 404 missing or out of scope, 409 schedule/state
 * conflict, 422 business validation.</p>
 */
@Service
@Transactional
public class BookingService {
    private final BookingRepository bookings;
    private final BookingHistoryRepository histories;
    private final BookingPriceBlockRepository blocks;
    private final RecurringOccurrenceRepository occurrences;
    private final CourtSchedule schedule;
    private final Pricing pricing;
    private final BookingRequestGuard guard;
    private final OrderBookingPort orders;
    private final CoachSchedule coaches;
    private final RefundPort refunds;
    private final LoyaltyEventPort loyalty;
    private final BookingViews views;
    private final JdbcTemplate sql;
    private final boolean simulatedPayment;
    private final jakarta.persistence.EntityManager entityManager;
    /** Resolved per call: the payment side depends on BookingService for its own locking. */
    private final ObjectProvider<CollectionLedgerPort> collections;

    /** Khởi tạo luồng đặt sân và giữ HLV theo cùng giao dịch. */
    BookingService(BookingRepository bookings, BookingHistoryRepository histories, BookingPriceBlockRepository blocks,
                   RecurringOccurrenceRepository occurrences, CourtSchedule schedule, Pricing pricing,
                   BookingRequestGuard guard, OrderBookingPort orders, RefundPort refunds, LoyaltyEventPort loyalty,
                   BookingViews views, JdbcTemplate sql, jakarta.persistence.EntityManager entityManager, CoachSchedule coaches,
                   @Value("${booking.simulated-payment.enabled:false}") boolean simulatedPayment,
                   ObjectProvider<CollectionLedgerPort> collections) {
        this.collections = collections;
        this.entityManager = entityManager;
        this.bookings = bookings;
        this.histories = histories;
        this.blocks = blocks;
        this.occurrences = occurrences;
        this.schedule = schedule;
        this.pricing = pricing;
        this.guard = guard;
        this.orders = orders;
        this.coaches = coaches;
        this.refunds = refunds;
        this.loyalty = loyalty;
        this.views = views;
        this.sql = sql;
        this.simulatedPayment = simulatedPayment;
    }

    // =============================================================================================
    // A. Customer booking (UC-009)
    // =============================================================================================

    /** Tạo Booking theo yêu cầu chống lặp, bao gồm lựa chọn thuê HLV. */
    public BookingView create(Actor actor, BookingRequest request) {
        if (!"customer".equals(actor.role())) {
            throw ContractException.forbidden("Chỉ khách hàng đặt sân online; nhân viên dùng chức năng walk-in.");
        }
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu.");
        long branchId = vn.edu.hsf302.pickleball.support.VenueValidation.id(request.branchId());
        long typeId = vn.edu.hsf302.pickleball.support.VenueValidation.id(request.courtTypeId());
        VenueSlot slot = BookingValidation.playSlot(request.date(), request.startTime(), request.endTime());
        int count = BookingValidation.courtCount(request.courtCount());
        CollectionMode mode = CollectionMode.of(BookingValidation.collectionMode(request.collectionMode()));
        UUID requestId = BookingValidation.requestId(request.bookingRequestId());
        var coach = request.coachSlot();
        var coachSlot = coach == null ? null : coaches.slot(slot.utcStart(), coach);
        var coachId = coach == null ? null : vn.edu.hsf302.pickleball.support.VenueValidation.id(coach.coachId());
        var draft = new Draft(branchId, typeId, slot, count, SourceKind.ONLINE, mode, actor.accountId(), null, null, null,
                coachId, coachSlot);
        long id = guard.execute(actor.accountId(), requestId, draft.payload(), () -> insert(actor, draft, null));
        return views.view(bookings.findById(id).orElseThrow(), actor, true);
    }

    // =============================================================================================
    // B. Walk-in at the front desk (UC-010)
    // =============================================================================================

    public BookingView createWalkIn(Actor actor, long branchId, WalkInRequest request) {
        requireOperator(actor, branchId);
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu.");
        long typeId = vn.edu.hsf302.pickleball.support.VenueValidation.id(request.courtTypeId());
        VenueSlot slot = BookingValidation.playSlot(request.date(), request.startTime(), request.endTime());
        int count = BookingValidation.courtCount(request.courtCount());
        String name = BookingValidation.name(request.contactName());
        String phone = BookingValidation.phone(request.contactPhone());
        UUID requestId = BookingValidation.requestId(request.bookingRequestId());
        var draft = new Draft(branchId, typeId, slot, count, SourceKind.WALK_IN, CollectionMode.AT_VENUE, null,
                name, phone, null);
        long id = guard.execute(actor.accountId(), requestId, draft.payload(), () -> insert(actor, draft, null));
        return views.view(bookings.findById(id).orElseThrow(), actor, true);
    }

    /** Giữ sân và HLV, chụp giá và mở Order chính trong cùng giao dịch. */
    @Transactional(propagation = Propagation.MANDATORY)
    public long insert(Actor actor, Draft draft, CourtSchedule.Decision lockedDecision) {
        requireType(draft.courtTypeId());
        var selection = new CourtSchedule.ByType(draft.courtTypeId(), draft.courtCount());
        var decision = lockedDecision != null ? lockedDecision : schedule.lock(draft.branchId(), List.of(selection));
        var hourly = draft.coachId() == null ? null : coaches.lock(draft.branchId(), draft.coachId());
        LocalDateTime now = decision.nowUtc();
        BookingValidation.requireBookable(draft.slot(), now);
        var quote = pricing.quote(draft.branchId(), draft.courtTypeId(), draft.slot(), draft.courtCount());
        boolean online = draft.mode() == CollectionMode.ONLINE;
        var booking = new Booking(draft.branchId(), draft.courtTypeId(), draft.source(), draft.mode(), draft.courtCount(),
                draft.slot().utcStart(), draft.slot().utcEnd(), online ? BookingStatus.HELD : BookingStatus.CONFIRMED);
        booking.linkCustomer(draft.customerAccountId(), actor.accountId());
        if (draft.source() == SourceKind.WALK_IN) booking.walkInContact(draft.walkInName(), draft.walkInPhone());
        booking.linkOccurrence(draft.occurrenceId());
        booking.priceTotal(quote.total());
        if (!online) booking.markConfirmedAt(now);
        bookings.saveAndFlush(booking);
        long id = booking.getId();

        schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(draft.slot(),
                new CourtSchedule.Booking(id, online), selection)));
        saveBlocks(id, null, quote);
        histories.save(new BookingHistory(id, actor.accountId(), BookingEvents.CREATED, now, null, booking.getStatus(),
                draft.source() == SourceKind.WALK_IN ? "Walk-in tại quầy" : null)
                .interval(null, null, booking.getStartsAt(), booking.getEndsAt()).price(null, quote.total()));
        var reservation = hourly == null ? null : coaches.reserve(booking, draft.coachId(), draft.coachSlot(),
                hourly, now, online ? decision.onlineHoldUntil(draft.slot()) : null);
        long orderId = orders.createForBooking(id, draft.branchId(), draft.customerAccountId(), actor.accountId(),
                draft.walkInName(), draft.walkInPhone(), quote.total());
        if (reservation != null) {
            coaches.addOrderLine(orderId, reservation);
            var total = quote.total().add(reservation.fee());
            booking.priceTotal(total);
            sql.update("UPDATE dbo.orders SET amount_due = ? WHERE order_id = ?", total, orderId);
        }
        return id;
    }

    // =============================================================================================
    // Read
    // =============================================================================================

    @Transactional(readOnly = true)
    public BookingView get(Actor actor, long bookingId) {
        var booking = bookings.findById(bookingId).orElseThrow(ContractException::notFound);
        requireAccess(actor, booking);
        return views.view(booking, actor, true);
    }

    @Transactional(readOnly = true)
    public PageView<BookingView> mine(Actor actor, String status, PageQuery page) {
        if (!"customer".equals(actor.role())) throw ContractException.forbidden("Chỉ dành cho khách hàng.");
        var pageable = PageRequest.of(page.page(), page.size(), Sort.by(Sort.Direction.DESC, "startsAt", "id"));
        var result = status == null || status.isBlank()
                ? bookings.findByCustomerAccountId(actor.accountId(), pageable)
                : bookings.findByCustomerAccountIdAndStatusIn(actor.accountId(), statuses(status), pageable);
        return new PageView<>(views.summaries(result.getContent(), actor),
                page.page(), page.size(), result.getTotalElements());
    }

    @Transactional(readOnly = true)
    public PageView<BookingView> branchDay(Actor actor, long branchId, LocalDate date, PageQuery page) {
        requireOperator(actor, branchId);
        if (date == null) throw ContractException.invalidRequest("Cần ngày (yyyy-MM-dd).");
        var from = new VenueSlot(date.atStartOfDay(), date.atTime(23, 59)).utcStart();
        var to = date.plusDays(1).atStartOfDay().atZone(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        var result = bookings.findByBranchIdAndStartsAtGreaterThanEqualAndStartsAtLessThan(branchId,
                from.toInstant(ZoneOffset.UTC), to.toInstant(ZoneOffset.UTC),
                PageRequest.of(page.page(), page.size(), Sort.by("startsAt", "id")));
        return new PageView<>(views.summaries(result.getContent(), actor),
                page.page(), page.size(), result.getTotalElements());
    }

    // =============================================================================================
    // C. Cancel (UC-012)
    // =============================================================================================

    public BookingView cancel(Actor actor, long bookingId, CancelRequest request) {
        String reason = BookingValidation.reason(request == null ? null : request.reason());
        var locked = lock(bookingId, List.of());
        requireAccess(actor, locked.booking());
        cancelLocked(actor, locked, reason);
        return views.view(locked.booking(), actor, true);
    }

    /** Cancels a locked Booking. Repeating the cancel is a no-op (idempotent). */
    @Transactional(propagation = Propagation.MANDATORY)
    /** Hủy Booking và giải phóng các lượt HLV liên quan. */
    public void cancelLocked(Actor actor, Locked locked, String reason) {
        var booking = locked.booking();
        if (booking.getStatus() == BookingStatus.CANCELLED) return;
        LocalDateTime now = locked.decision().nowUtc();
        if (!booking.canCancel(now)) {
            throw ContractException.conflict("STATE_CONFLICT",
                    "Chỉ hủy được Booking đang hoạt động và trước giờ bắt đầu (trạng thái hiện tại: "
                            + booking.getStatus().code() + ").");
        }
        var before = booking.getStatus();
        boolean paid = orders.find(bookingId(booking)).map(OrderBookingPort.OrderInfo::collected).orElse(false);
        if (paid && booking.getCollectionMode() == CollectionMode.AT_VENUE
                && actor != null && "customer".equals(actor.role())) {
            throw ContractException.conflict("VENUE_PAYMENT_COLLECTED",
                    "Nhân viên đã xác nhận thu tiền tại sân. Vui lòng liên hệ quầy nếu cần hủy lịch.");
        }
        boolean fullRefund = booking.qualifiesForFullRefund(now);
        transition(booking::cancel);
        coaches.transition(booking.getId(), "held", "cancelled");
        coaches.transition(booking.getId(), "confirmed", "cancelled");
        schedule.release(locked.decision(), locked.allocationIds());
        String note;
        if (!paid) {
            orders.cancelForBooking(booking.getId());
            note = null;
        } else if (fullRefund) {
            refunds.requestRefund(booking.getId(), booking.getConfirmedTotal(),
                    reason == null ? "Hủy trước 24 giờ" : reason);
            note = "Hủy đủ điều kiện hoàn tiền. Xem tiến độ và số tiền đã hoàn trong đơn hàng.";
        } else {
            note = "Hủy trong vòng 24 giờ trước giờ chơi: không hoàn tiền theo chính sách.";
        }
        histories.save(new BookingHistory(booking.getId(), actor == null ? null : actor.accountId(),
                BookingEvents.CANCELLED, now, before, booking.getStatus(), join(reason, note)));
        if (booking.getOccurrenceId() != null) {
            occurrences.findById(booking.getOccurrenceId()).ifPresent(o -> o.cancel());
        }
    }

    // =============================================================================================
    // D. Reschedule (UC-013, BR-023)
    // =============================================================================================

    /** Đổi sân và HLV cùng giao dịch, giữ nguyên buổi cũ nếu lịch mới xung đột. */
    public BookingView reschedule(Actor actor, long bookingId, RescheduleRequest request) {
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu.");
        VenueSlot slot = BookingValidation.playSlot(request.date(), request.startTime(), request.endTime());
        Long typeId = sql.queryForList("SELECT court_type_id FROM dbo.booking WHERE booking_id = ?", Long.class, bookingId)
                .stream().findFirst().orElseThrow(ContractException::notFound);
        Integer count = sql.queryForObject("SELECT requested_court_count FROM dbo.booking WHERE booking_id = ?",
                Integer.class, bookingId);
        var selection = new CourtSchedule.ByType(typeId, count);
        var locked = lock(bookingId, List.of(selection));
        var booking = locked.booking();
        requireAccess(actor, booking);
        LocalDateTime now = locked.decision().nowUtc();
        if (booking.getStatus() != BookingStatus.HELD && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw ContractException.conflict("STATE_CONFLICT", "Chỉ đổi lịch Booking đang giữ hoặc đã xác nhận.");
        }
        if (!now.isBefore(booking.getStartsAt())) {
            throw ContractException.conflict("STATE_CONFLICT", "Không đổi lịch sau giờ bắt đầu.");
        }
        BookingValidation.requireBookable(slot, now);
        if (slot.utcStart().equals(booking.getStartsAt()) && slot.utcEnd().equals(booking.getEndsAt())) {
            return views.view(booking, actor, true);
        }
        boolean held = booking.isHeld();
        LocalDateTime oldHold = held ? sql.queryForObject("""
                SELECT MIN(hold_expires_at) FROM dbo.court_allocation WHERE booking_id = ? AND allocation_status = 'held'
                """, LocalDateTime.class, booking.getId()) : null;
        var quote = pricing.quote(booking.getBranchId(), booking.getCourtTypeId(), slot, booking.getRequestedCourtCount());
        var total = quote.total().add(coaches.principalFee(bookingId));
        boolean paid = orders.find(booking.getId()).map(OrderBookingPort.OrderInfo::collected).orElse(false);
        if (paid && total.compareTo(booking.getConfirmedTotal()) != 0) {
            String consequence = booking.qualifiesForFullRefund(now)
                    ? "Nếu hủy ngay, lượt này đủ điều kiện gửi yêu cầu hoàn tiền."
                    : "Nếu hủy ngay, lượt này không đủ điều kiện hoàn tiền theo mốc 24 giờ.";
            throw ContractException.conflict("PRICE_CHANGED",
                    "Booking đã thanh toán và khung mới có giá khác (" + total.toPlainString()
                            + " VND). Lịch cũ vẫn được giữ. " + consequence);
        }
        // The old and new courts are locked together, so releasing then allocating is atomic: if the new
        // slot cannot be allocated the transaction rolls back and the original slot stays held (BR-023).
        schedule.release(locked.decision(), locked.allocationIds());
        schedule.checkAndAllocate(locked.decision(), List.of(new CourtSchedule.CourtPlan(slot,
                new CourtSchedule.Booking(booking.getId(), held), selection)));
        coaches.move(booking, slot, now,
                oldHold != null && slot.utcStart().isBefore(oldHold) ? slot.utcStart() : oldHold);
        if (held && oldHold != null) {
            sql.update("""
                    UPDATE dbo.court_allocation SET hold_expires_at = CASE WHEN ? < starts_at THEN ? ELSE starts_at END
                    WHERE booking_id = ? AND allocation_status = 'held'
                    """, oldHold, oldHold, booking.getId());
        }
        var startsBefore = booking.getStartsAt();
        var endsBefore = booking.getEndsAt();
        BigDecimal priceBefore = booking.getConfirmedTotal();
        transition(() -> booking.reschedule(slot.utcStart(), slot.utcEnd()));
        booking.priceTotal(total);
        var history = histories.saveAndFlush(new BookingHistory(booking.getId(), actor.accountId(),
                BookingEvents.RESCHEDULED, now, booking.getStatus(), booking.getStatus(), null)
                .interval(startsBefore, endsBefore, booking.getStartsAt(), booking.getEndsAt())
                .price(priceBefore, total));
        saveBlocks(booking.getId(), history.getId(), quote);
        if (!paid) orders.updateAmount(booking.getId(), quote.total());
        return views.view(booking, actor, true);
    }

    // =============================================================================================
    // Payment hand-off (front desk collection and the simulated online gateway)
    // =============================================================================================

    /** Staff records the court fee collected at the venue (BR-025: before check-in). */
    public BookingView collect(Actor actor, long branchId, long bookingId) {
        return collect(actor, branchId, bookingId, null);
    }

    /**
     * At-venue collection with the channel and evidence the front desk already verified.
     * A missing body stays cash, matching the earlier collect call.
     */
    public BookingView collect(Actor actor, long branchId, long bookingId, CollectionRequest request) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var order = orders.find(booking.getId()).orElseThrow(ContractException::notFound);
        if (order.collected()) return views.view(booking, actor, true);
        if (booking.getStatus() != BookingStatus.CONFIRMED || booking.getCollectionMode() != CollectionMode.AT_VENUE) {
            throw ContractException.conflict("STATE_CONFLICT", "Chỉ thu tại quầy cho Booking trả tại sân đã xác nhận.");
        }
        String channel = "cash";
        String evidence = null;
        if (request != null) {
            channel = request.channel() == null || request.channel().isBlank() ? "cash" : request.channel();
            if (!"cash".equals(channel) && !"bank_transfer".equals(channel)) {
                throw ContractException.validation("Chọn tiền mặt hoặc chuyển khoản.");
            }
            evidence = request.evidenceRef() == null ? "" : request.evidenceRef().strip();
            if ("bank_transfer".equals(channel) && (evidence.isEmpty() || evidence.length() > 200)) {
                throw ContractException.validation("Cần mã giao dịch chuyển khoản đã xác minh.");
            }
            if (request.observedAmount() == null || request.observedAmount().compareTo(order.amountDue()) != 0) {
                throw ContractException.stateConflict("Số tiền thu phải bằng số tiền của đơn hiện tại.");
            }
            if (evidence.isEmpty()) evidence = null;
        }
        collections.getObject().recordCollection(booking.getId(), channel, evidence);
        confirmPaid(actor, locked, "cash".equals(channel) ? "Thu tiền mặt tại quầy" : "Thu chuyển khoản tại quầy");
        return views.view(booking, actor, true);
    }

    /**
     * Simulated online payment for the customer's held Booking. Enabled only with
     * booking.simulated-payment.enabled=true until the Payment module is connected.
     */
    public BookingView pay(Actor actor, long bookingId) {
        if (!simulatedPayment) throw ContractException.temporarilyUnavailable();
        var locked = lock(bookingId, List.of());
        var booking = locked.booking();
        requireAccess(actor, booking);
        if (orders.find(booking.getId()).map(OrderBookingPort.OrderInfo::collected).orElse(false)) {
            return views.view(booking, actor, true);
        }
        if (!booking.isHeld()) throw ContractException.conflict("STATE_CONFLICT", "Booking không ở trạng thái chờ thanh toán.");
        Integer expired = sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.court_allocation
                WHERE booking_id = ? AND allocation_status = 'held' AND hold_expires_at <= ?
                """, Integer.class, booking.getId(), locked.decision().nowUtc());
        if (expired > 0 || locked.allocationIds().isEmpty()) {
            throw ContractException.conflict("HOLD_EXPIRED", "Đã hết thời gian giữ sân. Vui lòng đặt lại.");
        }
        collections.getObject().recordCollection(booking.getId(), "online", "simulated-payment");
        confirmPaid(actor, locked, "Thanh toán online (giả lập)");
        return views.view(booking, actor, true);
    }

    /** Xác nhận thu tiền và chuyển cả sân lẫn HLV sang trạng thái xác nhận. */
    private void confirmPaid(Actor actor, Locked locked, String reason) {
        var booking = locked.booking();
        var now = locked.decision().nowUtc();
        orders.markCollected(booking.getId());
        if (booking.isHeld()) {
            var before = booking.getStatus();
            transition(() -> booking.confirm(now));
            coaches.transition(booking.getId(), "held", "confirmed");
            sql.update("""
                    UPDATE dbo.court_allocation SET allocation_status = 'allocated', hold_expires_at = NULL
                    WHERE booking_id = ? AND allocation_status = 'held'
                    """, booking.getId());
            histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.CONFIRMED, now,
                    before, booking.getStatus(), reason));
        } else {
            histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.COLLECTED, now,
                    booking.getStatus(), booking.getStatus(), reason));
        }
    }

    // =============================================================================================
    // E. Check-in / check-out / no-show (UC-014, UC-015)
    // =============================================================================================

    public BookingView checkIn(Actor actor, long branchId, long bookingId) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var now = locked.decision().nowUtc();
        if (booking.getStatus() == BookingStatus.CHECKED_IN) return views.view(booking, actor, true);
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw ContractException.conflict("STATE_CONFLICT", "Chỉ check-in Booking đã xác nhận.");
        }
        if (!booking.isWithinCheckInWindow(now)) {
            throw ContractException.conflict("CHECK_IN_WINDOW",
                    "Chỉ check-in từ 15 phút trước đến 15 phút sau giờ bắt đầu.");
        }
        if (!orders.find(booking.getId()).map(OrderBookingPort.OrderInfo::collected).orElse(false)) {
            throw ContractException.conflict("PAYMENT_REQUIRED", "Cần thu đủ tiền sân trước khi check-in.");
        }
        var before = booking.getStatus();
        transition(() -> booking.markCheckedIn(now));
        histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.CHECKED_IN, now, before,
                booking.getStatus(), null));
        return views.view(booking, actor, true);
    }

    /** Ghi bàn giao toàn bộ sân của lượt đã check-in trong cùng giao dịch. */
    public BookingView startCourtUse(Actor actor, long branchId, long bookingId) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var now = locked.decision().nowUtc();
        if (booking.getStatus() != BookingStatus.CHECKED_IN) {
            throw ContractException.conflict("STATE_CONFLICT", "Cần check-in trước khi bàn giao sân.");
        }
        var count = sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.court_allocation WHERE booking_id = ? AND allocation_status = 'in_use'
                """, Integer.class, bookingId);
        if (count == booking.getRequestedCourtCount()) return views.view(booking, actor, true);
        if (now.isBefore(booking.getStartsAt()) || !now.isBefore(booking.getEndsAt())) {
            throw ContractException.conflict("COURT_USE_WINDOW", "Chỉ bàn giao sân trong khung giờ đã đặt.");
        }
        var blocked = sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.court_allocation a
                JOIN dbo.court c ON c.court_id = a.court_id
                JOIN dbo.branch b ON b.branch_id = c.branch_id
                WHERE a.booking_id = ? AND a.allocation_status IN ('allocated','in_use')
                  AND (c.court_status <> 'active' OR b.operating_status <> 'active' OR EXISTS (
                      SELECT 1 FROM dbo.court_allocation other
                      WHERE other.court_id = a.court_id AND other.allocation_id <> a.allocation_id
                        AND other.allocation_status = 'in_use'))
                """, Integer.class, bookingId);
        if (blocked > 0 || locked.allocationIds().size() != booking.getRequestedCourtCount()) {
            throw ContractException.conflict("COURT_NOT_READY", "Sân chưa sẵn sàng. Chờ bàn giao lượt trước hoặc điều phối sân khác.");
        }
        int updated = sql.update("""
                UPDATE dbo.court_allocation SET allocation_status = 'in_use'
                WHERE booking_id = ? AND allocation_status = 'allocated'
                """, bookingId);
        if (updated + count != booking.getRequestedCourtCount()) {
            throw ContractException.conflict("COURT_NOT_READY", "Chưa đủ sân để bàn giao cho Booking.");
        }
        histories.save(new BookingHistory(bookingId, actor.accountId(), BookingEvents.COURT_USE_STARTED, now,
                booking.getStatus(), booking.getStatus(), null));
        return views.view(booking, actor, true);
    }

    private void requireHandover(Booking booking, LocalDateTime now) {
        if (booking.getStatus() != BookingStatus.CHECKED_IN || now.isBefore(booking.getStartsAt())
                || sql.queryForObject("""
                    SELECT COUNT(*) FROM dbo.court_allocation
                    WHERE booking_id=? AND allocation_status='in_use'
                    """, Integer.class, booking.getId()) != booking.getRequestedCourtCount()) {
            throw ContractException.stateConflict("Chỉ có thể kết thúc sau khi đã bàn giao đủ sân cho khách.");
        }
    }

    public BookingView endCoach(Actor actor, long branchId, long bookingId, long reservationId) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var now = locked.decision().nowUtc();
        requireHandover(booking, now);
        int changed = sql.update("""
            UPDATE dbo.coach_reservation SET ended_at=?, reservation_status='completed'
            WHERE booking_id=? AND coach_reservation_id=? AND reservation_status='confirmed'
              AND starts_at<=? AND ends_at>? AND ended_at IS NULL
            """,now,bookingId,reservationId,now,now);
        if (changed != 1) throw ContractException.stateConflict("Lượt HLV chưa bắt đầu hoặc đã kết thúc.");
        histories.save(new BookingHistory(bookingId,actor.accountId(),"coach_ended",now,
                booking.getStatus(),booking.getStatus(),"Kết thúc sớm lượt HLV #" + reservationId));
        return views.view(booking,actor,true);
    }

    /** Hoàn tất buổi và các lượt thuê HLV đã xác nhận. */
    public BookingView checkOut(Actor actor, long branchId, long bookingId) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var now = locked.decision().nowUtc();
        if (booking.getStatus() == BookingStatus.COMPLETED) return views.view(booking, actor, true);
        var before = booking.getStatus();
        requireHandover(booking, now);
        transition(() -> booking.markCheckedOut(now));
        sql.update("""
                UPDATE dbo.coach_reservation SET reservation_status='completed', hold_expires_at=NULL,
                    ended_at=CASE WHEN ends_at>? THEN ? ELSE ends_at END
                WHERE booking_id=? AND reservation_status='confirmed'
                """,now,now,bookingId);
        schedule.release(locked.decision(), locked.allocationIds());
        orders.markCompleted(booking.getId());
        histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.CHECKED_OUT, now, before,
                booking.getStatus(), null));
        if (booking.getOccurrenceId() != null) occurrences.findById(booking.getOccurrenceId()).ifPresent(o -> o.complete());
        loyalty.onBookingCompleted(booking.getId());
        return views.view(booking, actor, true);
    }

    /** Đánh dấu vắng mặt và giải phóng lịch HLV. */
    public BookingView markNoShow(Actor actor, long branchId, long bookingId) {
        requireOperator(actor, branchId);
        var locked = lock(bookingId, List.of());
        var booking = inBranch(locked.booking(), branchId);
        var now = locked.decision().nowUtc();
        if (booking.getStatus() == BookingStatus.NO_SHOW) return views.view(booking, actor, true);
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw ContractException.conflict("STATE_CONFLICT", "Chỉ đánh dấu vắng mặt Booking đã xác nhận.");
        }
        if (!booking.isPastNoShowDeadline(now)) {
            throw ContractException.conflict("CHECK_IN_WINDOW", "Chỉ đánh dấu vắng mặt sau 15 phút kể từ giờ bắt đầu.");
        }
        var before = booking.getStatus();
        transition(booking::markNoShow);
        coaches.transition(booking.getId(), "confirmed", "cancelled");
        schedule.release(locked.decision(), locked.allocationIds());
        boolean paid = orders.find(booking.getId()).map(OrderBookingPort.OrderInfo::collected).orElse(false);
        if (!paid) orders.cancelForBooking(booking.getId());
        histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.NO_SHOW, now, before,
                booking.getStatus(), paid ? "Khách vắng mặt: tiền đã thu không hoàn" : "Khách vắng mặt: hủy Order chưa thu"));
        return views.view(booking, actor, true);
    }

    // =============================================================================================
    // F. Replace a court (UC-016)
    // =============================================================================================

    public BookingView replaceCourt(Actor actor, long branchId, long bookingId, ReplaceCourtRequest request) {
        requireOperator(actor, branchId);
        if (request == null) throw ContractException.invalidRequest("Thiếu nội dung yêu cầu.");
        long current = vn.edu.hsf302.pickleball.support.VenueValidation.id(request.currentCourtId());
        long replacement = vn.edu.hsf302.pickleball.support.VenueValidation.id(request.replacementCourtId());
        if (current == replacement) throw ContractException.validation("Sân thay phải khác sân hiện tại.");
        var locked = lock(bookingId, List.of(new CourtSchedule.SpecificCourts(List.of(current, replacement))));
        var booking = inBranch(locked.booking(), branchId);
        if (booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.CHECKED_IN
                && booking.getStatus() != BookingStatus.HELD) {
            throw ContractException.conflict("STATE_CONFLICT", "Chỉ đổi sân cho Booking đang hoạt động.");
        }
        var currentAllocation = sql.queryForList("""
                SELECT allocation_id FROM dbo.court_allocation
                WHERE booking_id = ? AND court_id = ? AND allocation_status IN ('held', 'allocated', 'in_use')
                """, Long.class, booking.getId(), current);
        if (currentAllocation.isEmpty()) throw ContractException.notFound();
        String previousStatus = sql.queryForObject("SELECT allocation_status FROM dbo.court_allocation WHERE allocation_id = ?",
                String.class, currentAllocation.getFirst());
        schedule.release(locked.decision(), currentAllocation);
        var slot = new VenueSlot(VenueSlot.local(booking.getStartsAt()), VenueSlot.local(booking.getEndsAt()));
        var created = schedule.checkAndAllocate(locked.decision(), List.of(new CourtSchedule.CourtPlan(slot,
                new CourtSchedule.Booking(booking.getId(), booking.isHeld()),
                new CourtSchedule.SpecificCourts(List.of(replacement)))));
        if ("in_use".equals(previousStatus)) {
            sql.update("UPDATE dbo.court_allocation SET allocation_status = 'in_use' WHERE allocation_id = ?", created.getFirst());
        }
        String codes = String.join(" → ", sql.queryForList(
                "SELECT court_code FROM dbo.court WHERE court_id IN (?, ?) ORDER BY CASE WHEN court_id = ? THEN 0 ELSE 1 END",
                String.class, current, replacement, current));
        histories.save(new BookingHistory(booking.getId(), actor.accountId(), BookingEvents.COURT_REPLACED,
                locked.decision().nowUtc(), booking.getStatus(), booking.getStatus(), "Đổi sân " + codes));
        return views.view(booking, actor, true);
    }

    // =============================================================================================
    // Hold expiry job (one transaction per Booking, see BookingExpiryJob)
    // =============================================================================================

    @Transactional(readOnly = true)
    public List<Long> expiredHeldIds() {
        return bookings.findExpiredHeld();
    }

    /** Expires one held Booking whose hold passed. Late payments go to reconciliation (BR-045). */
    /** Hết hạn lượt giữ sân và HLV trong cùng giao dịch. */
    public boolean expireOne(long bookingId) {
        var locked = lock(bookingId, List.of());
        var booking = locked.booking();
        var now = locked.decision().nowUtc();
        if (!booking.isHeld()) return false;
        Integer due = sql.queryForObject("""
                SELECT COUNT(*) FROM dbo.court_allocation
                WHERE booking_id = ? AND allocation_status = 'held' AND hold_expires_at <= ?
                """, Integer.class, booking.getId(), now);
        if (due == 0) return false;
        var before = booking.getStatus();
        transition(booking::expire);
        coaches.transition(booking.getId(), "held", "expired");
        sql.update("""
                UPDATE dbo.court_allocation SET allocation_status = 'expired', released_at = ?
                WHERE booking_id = ? AND allocation_status = 'held'
                """, now, booking.getId());
        orders.cancelForBooking(booking.getId());
        histories.save(new BookingHistory(booking.getId(), null, BookingEvents.EXPIRED, now, before, booking.getStatus(),
                "Hết thời gian giữ sân 15 phút"));
        return true;
    }

    // =============================================================================================
    // helpers
    // =============================================================================================

    /** Khóa sân và HLV trước Booking theo thứ tự khóa dùng chung. */
    @Transactional(propagation = Propagation.MANDATORY)
    public Locked lock(long bookingId, List<CourtSchedule.Selection> extra) {
        Long branchId = sql.queryForList("SELECT branch_id FROM dbo.booking WHERE booking_id = ?", Long.class, bookingId)
                .stream().findFirst().orElseThrow(ContractException::notFound);
        var active = activeAllocations(bookingId);
        var selections = new ArrayList<CourtSchedule.Selection>(extra);
        var courtIds = new LinkedHashSet<Long>();
        active.forEach(row -> courtIds.add(row[1]));
        if (!courtIds.isEmpty()) selections.add(new CourtSchedule.SpecificCourts(List.copyOf(courtIds)));
        var decision = schedule.lock(branchId, selections);
        coaches.lockForBooking(bookingId);
        var booking = bookings.findByIdForUpdate(bookingId).orElseThrow(ContractException::notFound);
        // The row is now locked; refresh in case this transaction had already loaded an older copy.
        entityManager.refresh(booking);
        var latest = activeAllocations(bookingId);
        if (latest.stream().anyMatch(row -> !courtIds.contains(row[1]))) {
            throw ContractException.conflict("SCHEDULE_CONFLICT", "Phân sân vừa thay đổi. Vui lòng tải lại Booking và thử lại.");
        }
        return new Locked(booking, decision, latest.stream().map(row -> row[0]).toList());
    }

    private List<long[]> activeAllocations(long bookingId) {
        return sql.query("""
                SELECT allocation_id, court_id FROM dbo.court_allocation
                WHERE booking_id = ? AND allocation_status IN ('held', 'allocated', 'in_use') ORDER BY allocation_id
                """, (r, i) -> new long[] {r.getLong(1), r.getLong(2)}, bookingId);
    }

    public void requireAccess(Actor actor, Booking booking) {
        switch (actor.role()) {
            case "customer" -> {
                if (booking.getCustomerAccountId() == null || booking.getCustomerAccountId() != actor.accountId()) {
                    throw ContractException.notFound();
                }
            }
            case "staff" -> scope(actor, booking.getBranchId());
            case "admin" -> { }
            default -> throw ContractException.notFound();
        }
    }

    private static Booking inBranch(Booking booking, long branchId) {
        if (booking.getBranchId() != branchId) throw ContractException.notFound();
        return booking;
    }

    private void requireType(long typeId) {
        if (sql.queryForList("SELECT 1 FROM dbo.court_type WHERE court_type_id = ?", Integer.class, typeId).isEmpty()) {
            throw ContractException.notFound();
        }
    }

    private void saveBlocks(long bookingId, Long historyId, Pricing.Quote quote) {
        for (var block : quote.blocks()) {
            var utc = block.startsAt().atZone(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
            blocks.save(new BookingPriceBlock(bookingId, block.ruleId(), historyId, utc, block.courtCount(),
                    block.unitPrice(), block.amount()));
        }
    }

    private static void transition(Runnable change) {
        try {
            change.run();
        } catch (IllegalStateTransitionException ex) {
            throw ContractException.conflict(ex.code(), ex.getMessage());
        }
    }

    private static List<BookingStatus> statuses(String csv) {
        try {
            return java.util.Arrays.stream(csv.split(",")).map(String::strip).filter(s -> !s.isEmpty())
                    .map(BookingStatus::of).toList();
        } catch (IllegalArgumentException ex) {
            throw ContractException.invalidRequest("Trạng thái lọc không hợp lệ.");
        }
    }

    private static long bookingId(Booking booking) { return booking.getId(); }

    private static String join(String first, String second) {
        if (first == null) return second;
        if (second == null) return first;
        String joined = first + " — " + second;
        return joined.length() > 1000 ? joined.substring(0, 1000) : joined;
    }

    /** Validated input of one Booking to write. */
    public record Draft(long branchId, long courtTypeId, VenueSlot slot, int courtCount, SourceKind source,
                 CollectionMode mode, Long customerAccountId, String walkInName, String walkInPhone, Long occurrenceId,
                 Long coachId, VenueSlot coachSlot) {
        /** Tạo yêu cầu đặt sân thông thường và buổi định kỳ. */
        public Draft(long branchId, long courtTypeId, VenueSlot slot, int courtCount, SourceKind source,
                     CollectionMode mode, Long customerAccountId, String walkInName, String walkInPhone, Long occurrenceId) {
            this(branchId, courtTypeId, slot, courtCount, source, mode, customerAccountId, walkInName, walkInPhone,
                    occurrenceId, null, null);
        }

        /** Băm cả lựa chọn HLV để phát hiện yêu cầu gửi lại khác nội dung. */
        public BookingRequestPayload payload() {
            return new BookingRequestPayload(branchId, courtTypeId, courtCount,
                    slot.utcStart().toInstant(ZoneOffset.UTC), slot.utcEnd().toInstant(ZoneOffset.UTC), mode.code(),
                    customerAccountId, walkInName, walkInPhone, coachId == null ? null : new BookingRequestPayload.CoachSlot(
                            coachId, coachSlot.utcStart().toInstant(ZoneOffset.UTC), coachSlot.utcEnd().toInstant(ZoneOffset.UTC)));
        }
    }

    public record Locked(Booking booking, CourtSchedule.Decision decision, List<Long> allocationIds) {}
}
