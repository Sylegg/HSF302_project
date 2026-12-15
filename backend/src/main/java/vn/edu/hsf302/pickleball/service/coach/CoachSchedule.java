package vn.edu.hsf302.pickleball.service.coach;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.CoachSlotRequest;
import vn.edu.hsf302.pickleball.entity.booking.Booking;
import vn.edu.hsf302.pickleball.entity.booking.BookingStatus;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.booking.BookingRepository;
import vn.edu.hsf302.pickleball.service.CoachQuoteReader;
import vn.edu.hsf302.pickleball.service.CourtSchedule;

@Service
public class CoachSchedule implements CoachQuoteReader {
    private final JdbcTemplate jdbc;
    private final BookingRepository bookings;
    private final CourtSchedule courts;
    private final jakarta.persistence.EntityManager entities;

    /** Khởi tạo dịch vụ khóa và giữ lịch HLV. */
    public CoachSchedule(JdbcTemplate jdbc, BookingRepository bookings, CourtSchedule courts,
                         jakarta.persistence.EntityManager entities) {
        this.jdbc = jdbc;
        this.bookings = bookings;
        this.courts = courts;
        this.entities = entities;
    }

    @Override
    @Transactional(readOnly = true)
    public Result quote(long branchId, long coachId, VenueSlot slot) {
        var prices = jdbc.queryForList("""
                SELECT current_hourly_price FROM dbo.coach
                WHERE coach_id = ? AND branch_id = ? AND coach_status = 'active'
                """, BigDecimal.class, coachId, branchId);
        if (prices.isEmpty()) {
            return new Result(false, BigDecimal.ZERO, "HLV không còn hoạt động tại chi nhánh này. Hãy chọn HLV khác.");
        }
        var now = jdbc.queryForObject("SELECT SYSUTCDATETIME()", LocalDateTime.class);
        String reason = unavailableReason(coachId, slot, now, 0);
        return reason == null ? new Result(true, fee(prices.getFirst(), slot), null)
                : new Result(false, BigDecimal.ZERO, reason);
    }

    private static BigDecimal fee(BigDecimal hourly, VenueSlot slot) {
        long blocks = Duration.between(slot.start(), slot.end()).toMinutes() / 30;
        return hourly.multiply(BigDecimal.valueOf(blocks)).divide(BigDecimal.valueOf(2), 4, RoundingMode.HALF_UP);
    }

    /** Khóa hồ sơ để các luồng thay lịch và giữ chỗ dùng cùng điểm tranh chấp. */
    public BigDecimal lock(long branch, long coach) {
        return jdbc.queryForList("""
                SELECT current_hourly_price FROM dbo.coach WITH (UPDLOCK, HOLDLOCK)
                WHERE coach_id = ? AND branch_id = ? AND coach_status = 'active'
                """, BigDecimal.class, coach, branch).stream().findFirst().orElseThrow(ContractException::notFound);
    }

    /** Chuyển giờ thuê thành khoảng hợp lệ trong ngày địa phương của Booking. */
    public VenueSlot slot(LocalDateTime bookingStart, CoachSlotRequest request) {
        if (request.startTime() == null || request.endTime() == null) {
            throw ContractException.validation("Nhập đủ giờ bắt đầu và kết thúc thuê HLV.");
        }
        if (!onBlock(request.startTime()) || !onBlock(request.endTime())) {
            throw ContractException.validation("Giờ thuê HLV phải ở mốc phút 00 hoặc 30.");
        }
        if (!request.startTime().isBefore(request.endTime())) {
            throw ContractException.validation("Giờ kết thúc thuê HLV phải sau giờ bắt đầu.");
        }
        var date = VenueSlot.local(bookingStart).toLocalDate();
        var slot = new VenueSlot(date.atTime(request.startTime()), date.atTime(request.endTime()));
        if (Duration.between(slot.start(), slot.end()).toMinutes() < 60) {
            throw ContractException.validation("Thời gian thuê HLV tối thiểu 60 phút.");
        }
        return slot;
    }

    /** Giữ lượt thuê sau khi kiểm khoảng Booking, giờ khả dụng và xung đột. */
    public Reservation reserve(Booking booking, long coach, VenueSlot slot, BigDecimal hourly,
                               LocalDateTime now, LocalDateTime deadline) {
        if (slot.utcStart().isBefore(booking.getStartsAt()) || slot.utcEnd().isAfter(booking.getEndsAt())) {
            throw ContractException.stateConflict("Khung giờ thuê HLV phải nằm trọn trong giờ đặt sân.");
        }
        if (!slot.utcStart().isAfter(now)) {
            throw ContractException.stateConflict("Giờ bắt đầu thuê HLV phải ở tương lai.");
        }
        if (deadline != null && !deadline.isAfter(now)) {
            throw ContractException.stateConflict("Thời hạn giữ chỗ đã hết. Hãy chọn lại khung giờ thuê HLV.");
        }
        requireAvailable(coach, slot, now, 0);
        BigDecimal fee = fee(hourly, slot);
        long id = jdbc.queryForObject("""
                INSERT dbo.coach_reservation (coach_id, booking_id, starts_at, ends_at, reservation_status,
                    hold_expires_at, hourly_price_snapshot, confirmed_fee)
                OUTPUT inserted.coach_reservation_id VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, Long.class, coach, booking.getId(), slot.utcStart(), slot.utcEnd(),
                deadline == null ? "confirmed" : "held", deadline, hourly, fee);
        return new Reservation(id, fee);
    }

    /** Kiểm giờ làm việc và lượt thuê giao nhau, bỏ qua lượt đang dời. */
    private void requireAvailable(long coach, VenueSlot slot, LocalDateTime now, long excluded) {
        String reason = unavailableReason(coach, slot, now, excluded);
        if (reason != null) {
            throw ContractException.stateConflict(reason);
        }
    }

    private String unavailableReason(long coach, VenueSlot slot, LocalDateTime now, long excluded) {
        var available = jdbc.queryForList("""
                SELECT coach_availability_id FROM dbo.coach_availability
                WHERE coach_id = ? AND weekday = ?
                  AND starts_at <= CONVERT(time(0), ?) AND ends_at >= CONVERT(time(0), ?)
                """, Long.class, coach, slot.start().getDayOfWeek().getValue(),
                slot.start().toLocalTime().toString(), slot.end().toLocalTime().toString());
        if (available.isEmpty()) {
            return "Khung giờ thuê nằm ngoài lịch khả dụng của HLV. Hãy đổi giờ hoặc chọn HLV khác.";
        }
        var conflicts = jdbc.queryForList("""
                SELECT coach_reservation_id FROM dbo.coach_reservation
                WHERE coach_id = ? AND starts_at < ? AND ends_at > ? AND coach_reservation_id <> ?
                  AND (reservation_status = 'confirmed' OR (reservation_status = 'held' AND hold_expires_at > ?))
                """, Long.class, coach, slot.utcEnd(), slot.utcStart(), excluded, now);
        return conflicts.isEmpty() ? null : "HLV đã có lượt thuê trùng giờ. Hãy đổi giờ hoặc chọn HLV khác.";
    }

    /** Thêm dòng phí HLV vào Order đã được khóa trong giao dịch hiện tại. */
    public void addOrderLine(long order, Reservation reservation) {
        jdbc.update("""
                INSERT dbo.order_item (order_id, item_kind, coach_reservation_id, quantity, unit_price, line_amount, fulfillment_status)
                VALUES (?, 'coach_fee', ?, 1, ?, ?, 'confirmed')
                """, order, reservation.id(), reservation.fee(), reservation.fee());
    }

    /** Gắn HLV vào Booking đã có, tạo Order bổ sung nếu Order chính đã thu. */
    @Transactional
    public void attach(Actor actor, Long routeBranch, long bookingId, long coach, CoachSlotRequest request) {
        Booking candidate = bookings.findById(bookingId).orElseThrow(ContractException::notFound);
        authorize(actor, routeBranch, candidate);
        var courtIds = jdbc.queryForList("""
                SELECT DISTINCT court_id FROM dbo.court_allocation
                WHERE booking_id = ? AND allocation_status IN ('held', 'allocated', 'in_use')
                """, Long.class, bookingId);
        var decision = courts.lock(candidate.getBranchId(), List.of(new CourtSchedule.SpecificCourts(courtIds)));
        BigDecimal hourly = lock(candidate.getBranchId(), coach);
        Booking booking = bookings.findByIdForUpdate(bookingId).orElseThrow(ContractException::notFound);
        entities.refresh(booking);
        authorize(actor, routeBranch, booking);
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw ContractException.stateConflict("Chỉ gắn thêm HLV cho Booking đã xác nhận.");
        }
        var interval = slot(booking.getStartsAt(), request);
        var now = decision.nowUtc();
        var prior = jdbc.queryForList("""
                SELECT coach_reservation_id FROM dbo.coach_reservation WHERE coach_id = ? AND booking_id = ?
                    AND starts_at = ? AND ends_at = ? AND reservation_status = 'confirmed'
                """, Long.class, coach, bookingId, interval.utcStart(), interval.utcEnd());
        if (!prior.isEmpty()) {
            return;
        }
        Reservation reservation = reserve(booking, coach, interval, hourly, now, null);
        var order = jdbc.query("""
                SELECT order_id, order_status, currency FROM dbo.orders WITH (UPDLOCK, HOLDLOCK)
                WHERE booking_id = ? AND order_kind = 'principal'
                """, (row, index) -> new Order(row.getLong(1), row.getString(2), row.getString(3)), bookingId)
                .stream().findFirst().orElseThrow(ContractException::notFound);
        long orderId = order.id();
        if (List.of("collected", "completed").contains(order.status())) {
            orderId = jdbc.queryForObject("""
                    INSERT dbo.orders (branch_id, booking_id, customer_account_id, created_by_account_id, order_kind,
                        order_status, amount_due, currency, created_at)
                    OUTPUT inserted.order_id VALUES (?, ?, ?, ?, 'additional', 'awaiting_collection', ?, ?, ?)
                    """, Long.class, booking.getBranchId(), bookingId, booking.getCustomerAccountId(), actor.accountId(),
                    reservation.fee(), order.currency(), now);
        } else if (List.of("draft", "awaiting_collection").contains(order.status())) {
            jdbc.update("UPDATE dbo.orders SET amount_due = amount_due + ? WHERE order_id = ?", reservation.fee(), orderId);
            booking.priceTotal(booking.getConfirmedTotal().add(reservation.fee()));
        } else {
            throw ContractException.stateConflict("Order không còn nhận thêm phí.");
        }
        addOrderLine(orderId, reservation);
    }

    /** Khóa HLV của các lượt đang hoạt động trước khi cập nhật Booking. */
    public void lockForBooking(long bookingId) {
        jdbc.queryForList("""
                SELECT c.coach_id FROM dbo.coach c WITH (UPDLOCK, HOLDLOCK)
                WHERE c.coach_id IN (SELECT r.coach_id FROM dbo.coach_reservation r
                    WHERE r.booking_id = ? AND r.reservation_status IN ('held', 'confirmed'))
                ORDER BY c.coach_id
                """, Long.class, bookingId);
    }

    /** Đồng bộ vòng đời lượt HLV với xác nhận, hủy hoặc hoàn tất Booking. */
    public void transition(long bookingId, String from, String to) {
        jdbc.update("""
                UPDATE dbo.coach_reservation SET reservation_status = ?, hold_expires_at = NULL
                WHERE booking_id = ? AND reservation_status = ?
                """, to, bookingId, from);
    }

    /** Dời lượt HLV theo độ lệch của buổi và giữ giá đã chụp. */
    public void move(Booking booking, VenueSlot target, LocalDateTime now, LocalDateTime deadline) {
        var shift = Duration.between(booking.getStartsAt(), target.utcStart());
        var reservations = jdbc.query("""
                SELECT coach_reservation_id, coach_id, starts_at, ends_at, reservation_status
                FROM dbo.coach_reservation WHERE booking_id = ? AND reservation_status IN ('held', 'confirmed')
                ORDER BY CASE WHEN ? > 0 THEN DATEDIFF_BIG(SECOND, starts_at, '19700101')
                              ELSE DATEDIFF_BIG(SECOND, '19700101', starts_at) END
                """, (row, index) -> new ActiveSlot(row.getLong(1), row.getLong(2),
                row.getTimestamp(3).toLocalDateTime(), row.getTimestamp(4).toLocalDateTime(), row.getString(5)),
                booking.getId(), shift.getSeconds());
        for (ActiveSlot row : reservations) {
            var start = row.start().plus(shift);
            var end = row.end().plus(shift);
            if (start.isBefore(target.utcStart()) || end.isAfter(target.utcEnd())
                    || ("held".equals(row.status()) && (deadline == null || !deadline.isAfter(now)))) {
                throw ContractException.stateConflict("Không thể chuyển lượt HLV vào buổi mới.");
            }
            requireAvailable(row.coach(), new VenueSlot(VenueSlot.local(start), VenueSlot.local(end)), now, row.id());
            jdbc.update("""
                    UPDATE dbo.coach_reservation SET starts_at = ?, ends_at = ?, hold_expires_at = ?
                    WHERE coach_reservation_id = ?
                    """, start, end, "held".equals(row.status()) ? deadline : null, row.id());
        }
    }

    /** Tính phí HLV của Order chính để bảo toàn khi đổi giá sân. */
    public BigDecimal principalFee(long bookingId) {
        return jdbc.queryForObject("""
                SELECT COALESCE(SUM(i.line_amount), 0) FROM dbo.order_item i
                JOIN dbo.orders o ON o.order_id = i.order_id
                WHERE o.booking_id = ? AND o.order_kind = 'principal' AND i.item_kind = 'coach_fee'
                """, BigDecimal.class, bookingId);
    }

    /** Chỉ cho phép chủ Booking hoặc nhân sự đúng phạm vi đặt HLV. */
    private static void authorize(Actor actor, Long branch, Booking booking) {
        boolean allowed = actor != null && (branch == null
                ? "customer".equals(actor.role()) && Objects.equals(booking.getCustomerAccountId(), actor.accountId())
                : branch == booking.getBranchId() && ("admin".equals(actor.role()) ||
                    ("staff".equals(actor.role()) && Objects.equals(actor.staffBranchId(), branch))));
        if (!allowed) {
            throw ContractException.forbidden("Không có quyền đặt HLV cho Booking này.");
        }
    }

    /** Kiểm giờ thuê nằm đúng ranh giới block. */
    private static boolean onBlock(LocalTime time) {
        return time.getMinute() % 30 == 0 && time.getSecond() == 0 && time.getNano() == 0;
    }

    public record Reservation(long id, BigDecimal fee) {}
    private record Order(long id, String status, String currency) {}
    private record ActiveSlot(long id, long coach, LocalDateTime start, LocalDateTime end, String status) {}
}
