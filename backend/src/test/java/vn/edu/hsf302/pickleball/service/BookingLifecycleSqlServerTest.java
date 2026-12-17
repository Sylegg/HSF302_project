package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.BranchRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.CourtRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.CourtTypeRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.Hour;
import vn.edu.hsf302.pickleball.dto.VenueApi.HoursRequest;
import vn.edu.hsf302.pickleball.dto.VenueApi.PriceRequest;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.dto.booking.BookingApi.*;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import vn.edu.hsf302.pickleball.service.booking.BookingService;
import vn.edu.hsf302.pickleball.service.booking.RecurringBookingService;

@SpringBootTest(properties = {
        "REFUND_PAYOUT_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "spring.datasource.url=${DB_TEST_URL}",
        "spring.datasource.username=${DB_TEST_USER:}",
        "spring.datasource.password=${DB_TEST_PASSWORD:}"
})
@Transactional
@EnabledIfEnvironmentVariable(named = "DB_TEST_URL",
        matches = "(?i)jdbc:sqlserver://[^;]*;(?:(?!database(?:Name)?=)[^;]+;)*"
                + "databaseName=HSF302_Foundation_Test(?:;(?!(?:database(?:Name)?=))[^;]+)*;?")
class BookingLifecycleSqlServerTest {
    @Autowired JdbcTemplate sql;
    @Autowired jakarta.persistence.EntityManager entityManager;
    @Autowired vn.edu.hsf302.pickleball.service.payment.PaymentService reconciliation;
    @Autowired vn.edu.hsf302.pickleball.service.payment.OnlinePaymentService onlinePayments;
    @Autowired vn.edu.hsf302.pickleball.service.payment.RefundService refunds;
    @Autowired VenueStore store;
    @Autowired VenueConfigurationService venue;
    @Autowired BookingService bookings;
    @Autowired vn.edu.hsf302.pickleball.service.order.OrderService orders;
    @Autowired RecurringBookingService recurring;
    private long branch;
    private long court;
    private String type;
    private Actor customer;
    private Actor staff;
    private LocalDate today;

    @Autowired vn.edu.hsf302.pickleball.service.coach.CoachPortal portal;

    @Test
    void completedCoachingUsesReservedMinutesAndSnapshotOnceForMultiCourtBooking() {
        long coach = sql.queryForObject("""
                INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price)
                OUTPUT inserted.coach_id VALUES (?, N'Coach QA','active',200000)
                """, Long.class, branch);
        LocalDate day = today.plusDays(1);
        sql.update("INSERT dbo.coach_availability(coach_id,weekday,starts_at,ends_at) VALUES (?,?,'07:00','22:00')",
                coach, day.getDayOfWeek().getValue());
        venue.saveCourt(branch, null, new CourtRequest(type, "TV3-2", "active"));
        var request = new BookingRequest(Long.toString(branch), type, day, "09:00", "11:00", 2, "at_venue",
                UUID.randomUUID().toString(), new CoachSlotRequest(Long.toString(coach),
                java.time.LocalTime.of(9,30), java.time.LocalTime.of(11,0)));
        var result = bookings.create(customer, request);
        sql.update("UPDATE dbo.coach SET current_hourly_price=500000 WHERE coach_id=?",coach);
        long booking = Long.parseLong(result.bookingId());
        sql.update("UPDATE dbo.booking SET booking_status='checked_in',checked_in_at=SYSUTCDATETIME() WHERE booking_id=?",booking);
        entityManager.clear();
        bookings.checkOut(staff,branch,booking);
        entityManager.flush();
        var rows = portal.stats(coach, day, day, "day");
        assertThat(rows).hasSize(1);
        assertThat(rows.getFirst()).containsEntry("sessions",1L).containsEntry("minutes",90)
                .containsEntry("knownFeeTotal","300000.0000");
        assertThat(portal.stats(-1,day,day,"day")).isEmpty();
    }

    @Test
    void expiredJointHoldReleasesCourtAndCoachAndContributesNoCompletedFees() {
        LocalDate day=today.plusDays(1);
        long coach=sql.queryForObject("""
                INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price)
                OUTPUT inserted.coach_id VALUES (?,N'Hold QA','active',120000)
                """,Long.class,branch);
        sql.update("INSERT dbo.coach_availability(coach_id,weekday,starts_at,ends_at) VALUES (?,?,'07:00','22:00')",
                coach,day.getDayOfWeek().getValue());
        var request=new BookingRequest(Long.toString(branch),type,day,"15:00","16:00",1,"online",
                UUID.randomUUID().toString(),new CoachSlotRequest(Long.toString(coach),
                java.time.LocalTime.of(15,0),java.time.LocalTime.of(16,0)));
        long booked=Long.parseLong(bookings.create(customer,request).bookingId());
        sql.update("UPDATE dbo.court_allocation SET hold_expires_at=DATEADD(second,-1,SYSUTCDATETIME()) WHERE booking_id=?",booked);
        assertThat(bookings.expireOne(booked)).isTrue();
        assertThat(sql.queryForObject("SELECT reservation_status FROM dbo.coach_reservation WHERE booking_id=?",String.class,booked)).isEqualTo("expired");
        assertThat(portal.stats(coach,day,day,"day")).isEmpty();
    }

    @Autowired vn.edu.hsf302.pickleball.service.coach.Coaches coaches;

    @Test
    void coachAvailabilityValidatesWeeklyHoursAndOwnership() {
        var self = availabilityCoach();
        var other = availabilityCoach();
        var monday = coachingHours(1, "09:00", "12:00");
        assertThat(coaches.updateOwnAvailability(self.account(), self.coach(), List.of(monday)))
                .containsExactly(monday);
        assertThatThrownBy(() -> coaches.ownAvailability(self.account(), other.coach()))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> coaches.updateOwnAvailability(self.account(), other.coach(), List.of()))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> coaches.updateOwnAvailability(self.account(), self.coach(),
                List.of(monday, coachingHours(1, "10:00", "13:00")))).hasMessageContaining("chồng nhau");
        assertThatThrownBy(() -> coaches.updateOwnAvailability(self.account(), self.coach(),
                List.of(coachingHours(1, "06:00", "09:00")))).hasMessageContaining("giờ hoạt động");
        assertThat(coaches.ownAvailability(self.account(), self.coach())).containsExactly(monday);
    }

    @Test
    void coachAvailabilityProtectsConfirmedAndUnexpiredHeldReservations() {
        var self = availabilityCoach();
        var confirmedDay = today.plusDays(1);
        var heldDay = today.plusDays(2);
        var confirmedHours = coachingHours(confirmedDay.getDayOfWeek().getValue(), "09:00", "11:00");
        var heldHours = coachingHours(heldDay.getDayOfWeek().getValue(), "09:00", "11:00");
        coaches.updateOwnAvailability(self.account(), self.coach(), List.of(confirmedHours, heldHours));
        bookCoach(self.coach(), confirmedDay, "at_venue");
        var held = bookCoach(self.coach(), heldDay, "online");
        assertThatThrownBy(() -> coaches.updateOwnAvailability(self.account(), self.coach(), List.of(heldHours)))
                .hasMessageContaining("lượt thuê đang có hiệu lực");
        assertThatThrownBy(() -> coaches.updateOwnAvailability(self.account(), self.coach(), List.of(confirmedHours)))
                .hasMessageContaining("lượt thuê đang có hiệu lực");
        sql.update("UPDATE dbo.coach_reservation SET hold_expires_at=DATEADD(second,-1,SYSUTCDATETIME()) WHERE booking_id=?", held);
        assertThat(coaches.updateOwnAvailability(self.account(), self.coach(), List.of(confirmedHours)))
                .containsExactly(confirmedHours);
    }

    private AvailabilityCoach availabilityCoach() {
        long coach = sql.queryForObject("""
                INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price)
                OUTPUT inserted.coach_id VALUES (?,N'Weekly availability test','active',100000)
                """, Long.class, branch);
        long account = sql.queryForObject("""
                INSERT dbo.account(role,coach_id,password_hash,account_status)
                OUTPUT inserted.account_id VALUES ('coach',?,'test','active')
                """, Long.class, coach);
        return new AvailabilityCoach(account, coach);
    }

    private long bookCoach(long coach, LocalDate date, String mode) {
        var request = new BookingRequest(Long.toString(branch), type, date, "09:00", "11:00", 1, mode,
                UUID.randomUUID().toString(), new CoachSlotRequest(Long.toString(coach),
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(11, 0)));
        return Long.parseLong(bookings.create(customer, request).bookingId());
    }

    private static vn.edu.hsf302.pickleball.service.coach.Coaches.Hour coachingHours(int day, String start, String end) {
        return new vn.edu.hsf302.pickleball.service.coach.Coaches.Hour(day, java.time.LocalTime.parse(start),
                java.time.LocalTime.parse(end));
    }

    private record AvailabilityCoach(long account, long coach) {}

    @BeforeEach
    void fixture() {
        assertThat(sql.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("HSF302_Foundation_Test");
        today = VenueSlot.local(store.now()).toLocalDate();
        branch = Long.parseLong(venue.saveBranch(null, new BranchRequest("TV3 lifecycle", "active")).branchId());
        type = venue.saveCourtType(null, new CourtTypeRequest("TV3 court", null)).courtTypeId();
        venue.saveHours(branch, new HoursRequest(java.util.stream.IntStream.rangeClosed(1, 7)
                .mapToObj(day -> new Hour(day, "07:00", "22:00")).toList()));
        court = Long.parseLong(venue.saveCourt(branch, null, new CourtRequest(type, "TV3-1", "active")).courtId());
        for (String group : List.of("weekday", "weekend")) {
            venue.savePrice(branch, null, new PriceRequest(type, group, "07:00", "22:00", today, null, "50000"));
        }
        customer = new Actor(account("customer", null, "0901999921"), "customer", null);
        staff = new Actor(account("staff", branch, "0901999922"), "staff", branch);
    }

    @Test
    void manualPayoutIsAuditedAndDetailsArePrivate() {
        var admin = new Actor(account("admin", null, "0901999926"), "admin", null);
        var created = bookings.create(customer, request(today.plusDays(3)));
        long order = Long.parseLong(created.orderId());
        bookings.collect(staff, branch, Long.parseLong(created.bookingId()));
        var recipient = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout(
                "transfer", "Test Bank", "001234567", "Nguyễn Văn A");
        var request = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest(
                "Sai số tiền", null, recipient);
        long id = Long.parseLong(refunds.requestMine(customer, order, request).refundId());
        assertThat(refunds.recipient(admin, id)).isEqualTo(recipient);
        assertThat(refunds.approve(admin, id).outcome()).isEqualTo("approved");
        assertThatThrownBy(() -> refunds.recordResult(admin, id, new RefundResultRequest(null, true)))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> refunds.recordResult(admin, id, new RefundResultRequest("  ")))
                .isInstanceOf(ContractException.class);
        String proof = UUID.randomUUID().toString();
        var paid = refunds.recordResult(admin, id,
                new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest(proof));
        assertThat(paid.outcome()).isEqualTo("completed");
        assertThat(paid.payout().proof()).isEqualTo(proof);
        assertThat(paid.payout().processedBy()).isEqualTo(admin.accountId());
        var mine = refunds.mine(customer, order).get(0);
        assertThat(mine.payout().suffix()).isEqualTo("4567");
        assertThat(mine.payout().proof()).isNull();
        assertThat(mine.payout().processedBy()).isNull();
        assertThatThrownBy(() -> refunds.recordResult(admin, id,
                new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest(proof)))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void cashRefundRequiresExplicitConfirmationAndRejectsManuallyEnteredNumbers() {
        var admin = new Actor(account("admin", null, "0901999926"), "admin", null);
        var created = bookings.create(customer, request(today.plusDays(3)));
        long order = Long.parseLong(created.orderId());
        bookings.collect(staff, branch, Long.parseLong(created.bookingId()));
        var request = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest("Thu sai", null);
        long id = Long.parseLong(refunds.requestMine(customer, order, request).refundId());
        refunds.approve(admin, id);
        for (var invalid : List.of(new RefundResultRequest(null), new RefundResultRequest("PC-123", true),
                new RefundResultRequest("12345"))) {
            assertThatThrownBy(() -> refunds.recordResult(admin, id, invalid)).isInstanceOf(ContractException.class);
        }
        assertThat(refunds.mine(customer, order).get(0).outcome()).isEqualTo("approved");
        assertThat(refunds.recordResult(admin, id, new RefundResultRequest(null, true)).payout().proof())
                .isEqualTo("PC-HT-%06d".formatted(id));
    }

    @Test
    void onlineReceiptUsesManualCashAndRejectionCanBeReadByCustomer() {
        var admin = new Actor(account("admin", null, "0901999926"), "admin", null);
        var created = bookings.create(customer, request(today.plusDays(3)));
        long order = Long.parseLong(created.orderId());
        bookings.collect(staff, branch, Long.parseLong(created.bookingId()));
        sql.update("""
                UPDATE dbo.financial_transaction SET provider_scope='vnpay'
                WHERE financial_transaction_id=(SELECT financial_transaction_id FROM dbo.order_collection WHERE order_id=?)
                """, order);
        var cash = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout("cash", null, null, null);
        var request = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest("Kiểm tra", null, cash);
        long rejected = Long.parseLong(refunds.requestMine(customer, order, request).refundId());
        refunds.reject(admin, rejected, new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundResultRequest("Thiếu thông tin"));
        assertThat(refunds.mine(customer, order).get(0).payout().rejectionReason()).isEqualTo("Thiếu thông tin");
        long id = Long.parseLong(refunds.requestMine(customer, order, request).refundId());
        var transfer = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout(
                "transfer", "Test Bank", "001234567", "Test Name");
        assertThat(refunds.choose(customer, order, id, transfer).payout().suffix()).isEqualTo("4567");
        assertThat(refunds.choose(customer, order, id, cash).payout().suffix()).isNull();
        assertThat(refunds.approve(admin, id).payout().method()).isEqualTo("cash");
        var result = refunds.recordResult(admin, id, new RefundResultRequest(null, true));
        assertThat(result.payout().proof()).isEqualTo("PC-HT-%06d".formatted(id));
        assertThat(sql.queryForObject("SELECT evidence_reference FROM dbo.financial_transaction WHERE financial_transaction_id=?",
                String.class, id)).isEqualTo(result.payout().proof());
        assertThatThrownBy(() -> refunds.recordResult(admin, id, new RefundResultRequest(null, true)))
                .isInstanceOf(ContractException.class);
        assertThat(result.outcome()).isEqualTo("completed");
        assertThat(orders.getMyOrder(customer.accountId(), order).collection().refundedAmount()).isPositive();
    }

    @Test
    void reconciliationCountsOnlyIncomingReceiptsEvenWhenRefundsArePending() {
        var admin = new Actor(account("admin", null, "0901999926"), "admin", null);
        var first = new vn.edu.hsf302.pickleball.dto.PageQuery(0, 1);
        long initial = reconciliation.listReconciliation(admin, first).totalItems();
        var created = bookings.create(customer, request(today.plusDays(3)));
        long order = Long.parseLong(created.orderId());
        bookings.collect(staff, branch, Long.parseLong(created.bookingId()));
        var request = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest("Kiểm tra", null);
        long id = Long.parseLong(refunds.requestMine(customer, order, request).refundId());
        sql.update("UPDATE dbo.financial_transaction SET reconciliation_status='pending' WHERE financial_transaction_id=?", id);
        assertThat(reconciliation.listReconciliation(admin, first).totalItems()).isEqualTo(initial);
        assertThat(refunds.mine(customer, order).get(0).outcome()).isEqualTo("reconciliation");
        assertThatThrownBy(() -> onlinePayments.recheck(admin, id)).isInstanceOf(ContractException.class)
                .hasMessageContaining("Quản lý hoàn tiền");
        sql.update("UPDATE dbo.financial_transaction SET reconciliation_status='pending' WHERE context_order_id=? AND flow_kind='receipt'", order);
        assertThat(reconciliation.listReconciliation(admin, first).totalItems()).isEqualTo(initial + 1);
        var receipts = reconciliation.listReconciliation(admin, new vn.edu.hsf302.pickleball.dto.PageQuery(0, 100));
        assertThat(receipts.items()).extracting("transactionId").doesNotContain(Long.toString(id));
        assertThat(receipts.items()).anyMatch(r -> Long.toString(order).equals(r.orderId()) && !r.canRecheck());
    }

    @Test
    void conversionRequiresEvidenceAndDoesNotPayUntilSeparateConfirmation() {
        var admin = new Actor(account("admin", null, "0901999926"), "admin", null);
        var created = bookings.create(customer, request(today.plusDays(3)));
        long order = Long.parseLong(created.orderId());
        bookings.collect(staff, branch, Long.parseLong(created.bookingId()));
        sql.update("""
                UPDATE dbo.financial_transaction SET provider_scope='vnpay'
                WHERE financial_transaction_id=(SELECT financial_transaction_id FROM dbo.order_collection WHERE order_id=?)
                """, order);
        var req = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.RefundRequest("Kiểm tra", null);
        long id = Long.parseLong(refunds.requestMine(customer, order, req).refundId());
        refunds.approve(admin, id);
        sql.update("""
                UPDATE dbo.financial_transaction SET payout_method='legacy_gateway', reconciliation_status='pending'
                WHERE financial_transaction_id=?
                """, id);
        var cash = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout("cash", null, null, null);
        var conversion = new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.ManualConversion(cash,"TEST-REF",true);
        assertThatThrownBy(() -> refunds.convert(customer, id, conversion))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThatThrownBy(() -> refunds.convert(admin, id,
                new vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.ManualConversion(cash,"",false)))
                .isInstanceOf(ContractException.class);
        var converted = refunds.convert(admin, id, conversion);
        assertThat(converted.outcome()).isEqualTo("approved");
        assertThat(converted.completedAmount()).isNull();
        assertThat(converted.payout().conversionReference()).isEqualTo("TEST-REF");
        assertThat(refunds.mine(customer, order).get(0).payout().conversionReference()).isNull();
        var payment = new RefundResultRequest(null, true);
        assertThat(refunds.recordResult(admin, id, payment).outcome()).isEqualTo("completed");
        assertThatThrownBy(() -> refunds.convert(admin, id, conversion)).isInstanceOf(ContractException.class);
    }

    @Test
    void authorizedViewsResolveCustomerAndWalkInContacts() {
        sql.update("UPDATE dbo.account SET display_name = ? WHERE account_id = ?", "An", customer.accountId());
        var booked = bookings.create(customer, request(today.plusDays(1)));
        var walkIn = bookings.createWalkIn(staff, branch, new WalkInRequest(type, today.plusDays(2),
                "18:00", "19:00", 1, "Binh", "0901999923", UUID.randomUUID().toString()));
        var rows = orders.listBranchOrders(branch);
        assertThat(rows).extracting(row -> row.customerName()).containsExactlyInAnyOrder("An", "Binh");
        assertThat(orders.getBranchOrder(branch, Long.parseLong(walkIn.orderId())).customerPhone()).isEqualTo("0901999923");
        assertThat(booked.customerPhone()).isNull();
        var detail = bookings.get(staff, Long.parseLong(booked.bookingId()));
        assertThat(detail.customerName()).isEqualTo("An");
        assertThat(detail.customerPhone()).isEqualTo("0901999921");
        assertThatThrownBy(() -> orders.getMyOrder(customer.accountId(), Long.parseLong(walkIn.orderId())))
                .isInstanceOf(ContractException.class);
    }

    @Test
    void staffCanMarkNoShowOnlyAfterGracePeriodAndReleaseCourt() {
        var later = store.now().plusHours(2);
        long upcoming = fixtureBooking(later, later.plusHours(1), "confirmed", "allocated");
        assertThatThrownBy(() -> bookings.markNoShow(staff, branch, upcoming))
                .isInstanceOfSatisfying(ContractException.class, error -> assertThat(error.code()).isEqualTo("CHECK_IN_WINDOW"));
        var start = store.now().minusMinutes(20);
        long id = fixtureBooking(start, start.plusHours(1), "confirmed", "allocated");
        assertThatThrownBy(() -> bookings.checkIn(staff, branch, id))
                .isInstanceOfSatisfying(ContractException.class, error -> assertThat(error.code()).isEqualTo("CHECK_IN_WINDOW"));
        var result = bookings.markNoShow(staff, branch, id);
        assertThat(result.status()).isEqualTo("no_show");
        assertThat(result.courts()).isEmpty();
        assertThat(sql.queryForObject("SELECT allocation_status FROM dbo.court_allocation WHERE booking_id=?",
                String.class, id)).isEqualTo("released");
    }

    @Test
    void checkoutOnlyShowsTheFinalCourtAfterReplacement() {
        var created = bookings.create(customer, request(today.plusDays(1)));
        long id = Long.parseLong(created.bookingId());
        var replacement = venue.saveCourt(branch, null, new CourtRequest(type, "TV3-2", "active"));
        bookings.replaceCourt(staff, branch, id, new ReplaceCourtRequest(Long.toString(court), replacement.courtId()));
        bookings.collect(staff, branch, id);
        bookings.checkIn(staff, branch, id);
        var completed = bookings.checkOut(staff, branch, id);
        assertThat(completed.courtCodes()).containsExactly("TV3-2");
        assertThat(completed.courts()).hasSize(1);
    }

    @Test
    void paidBookingCanCheckInEarlyButCannotStartCourtUseEarly() {
        var created = bookings.create(customer, request(today.plusDays(1)));
        long id = Long.parseLong(created.bookingId());
        bookings.collect(staff, branch, id);
        assertThat(bookings.checkIn(staff, branch, id).status()).isEqualTo("checked_in");
        assertThatThrownBy(() -> bookings.startCourtUse(staff, branch, id))
                .isInstanceOfSatisfying(ContractException.class, e -> assertThat(e.code()).isEqualTo("COURT_USE_WINDOW"));
    }

    @Test
    void customerCannotCancelAfterStaffCollectsAtVenue() {
        var created = bookings.create(customer, request(today.plusDays(3)));
        long id = Long.parseLong(created.bookingId());
        assertThat(bookings.collect(staff, branch, id).paid()).isTrue();
        assertThatThrownBy(() -> bookings.cancel(customer, id, null))
                .isInstanceOfSatisfying(ContractException.class, e -> assertThat(e.code()).isEqualTo("VENUE_PAYMENT_COLLECTED"));
    }

    @Test
    void paidRecurringSessionBlocksCustomerSeriesCancellation() {
        var first = today.plusDays(2);
        var request = seriesRequest(first, first.plusWeeks(1), "09:00", "10:00");
        var created = recurring.confirm(customer, new RecurringConfirmRequest(request, List.of()));
        var paid = created.occurrences().getFirst();
        bookings.collect(staff, branch, Long.parseLong(paid.bookingId()));
        long seriesId = Long.parseLong(created.seriesId());
        assertThatThrownBy(() -> recurring.cancelSeries(customer, seriesId, null))
                .isInstanceOfSatisfying(ContractException.class, e -> assertThat(e.code()).isEqualTo("VENUE_PAYMENT_COLLECTED"));
    }

    @Test
    void bookingAndRescheduleUseTheSameThirtyDayWindow() {
        var within = today.plusDays(30);
        var later = today.plusDays(31);
        var created = bookings.create(customer, request(within));
        long bookingId = Long.parseLong(created.bookingId());
        assertThat(created.status()).isEqualTo("confirmed");
        assertThatThrownBy(() -> bookings.create(customer, request(later)))
                .isInstanceOf(ContractException.class).hasMessageContaining("30 ngày");
        assertThatThrownBy(() -> bookings.createWalkIn(staff, branch, new WalkInRequest(type, later,
                "18:00", "19:00", 1, "Khách thử", "0901999923", UUID.randomUUID().toString())))
                .isInstanceOf(ContractException.class).hasMessageContaining("30 ngày");
        assertThatThrownBy(() -> bookings.reschedule(customer, bookingId, new RescheduleRequest(later, "18:00", "19:00")))
                .isInstanceOf(ContractException.class).hasMessageContaining("30 ngày");
        assertThat(bookings.get(customer, bookingId).slot().date()).isEqualTo(within);
        assertThat(sql.queryForObject("SELECT COUNT(*) FROM dbo.booking WHERE branch_id=?", Integer.class, branch))
                .isEqualTo(1);
    }

    @Test
    void previewSuggestsPricedReplacementAndCreatesOneOrderForEachKeptSession() {
        var first = today.plusDays(1);
        var request = seriesRequest(first, first.plusWeeks(1), "22:30", "23:30");
        var preview = recurring.preview(staff, request);
        assertThat(preview.occurrences()).hasSize(2).allSatisfy(row -> {
            assertThat(row.conflictCode()).isEqualTo("OUT_OF_HOURS");
            assertThat(row.proposedSlot().startTime()).isEqualTo("21:00");
            assertThat(row.proposedSlot().endTime()).isEqualTo("22:00");
            assertThat(row.proposedQuote()).isEqualTo("100000");
        });
        var choices = preview.occurrences().stream().map(row -> new OccurrenceChoice(row.originalSlot().date(),
                row.originalSlot().startTime(), row.originalSlot().endTime(), "replace",
                new SlotInput(row.proposedSlot().date(), row.proposedSlot().startTime(), row.proposedSlot().endTime()))).toList();
        var confirmation = new RecurringConfirmRequest(request, choices);
        var created = recurring.confirm(customer, confirmation);
        long seriesId = Long.parseLong(created.seriesId());
        assertThat(recurring.confirm(customer, confirmation).seriesId()).isEqualTo(created.seriesId());
        assertThat(created.occurrences()).extracting(OccurrenceView::orderId).doesNotContainNull().doesNotHaveDuplicates();
        long firstId = Long.parseLong(created.occurrences().getFirst().occurrenceId());
        var cancelled = recurring.cancelOccurrence(staff, seriesId, firstId, null);
        assertThat(cancelled.occurrences()).extracting(OccurrenceView::bookingStatus).containsExactly("cancelled", "confirmed");
        assertThat(recurring.cancelSeries(customer, seriesId, null).occurrences())
                .extracting(OccurrenceView::bookingStatus).containsOnly("cancelled");
    }

    @Test
    void recurringPreviewFlagsOutOfWindowAndRejectsWrongBranchStaff() {
        var later = today.plusDays(40);
        var request = seriesRequest(later, later, "18:00", "19:00");
        var row = recurring.preview(customer, request).occurrences().getFirst();
        assertThat(row.available()).isFalse();
        assertThat(row.conflictCode()).isEqualTo("OUTSIDE_WINDOW");
        assertThat(row.proposedSlot()).isNull();
        assertThatThrownBy(() -> recurring.preview(new Actor(staff.accountId(), "staff", branch + 1), request))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> recurring.confirm(customer, new RecurringConfirmRequest(request, List.of())))
                .isInstanceOf(ContractException.class).hasMessageContaining("30 ngày");
        assertThat(sql.queryForObject("SELECT COUNT(*) FROM dbo.recurring_series WHERE branch_id=?", Integer.class, branch))
                .isZero();
    }

    @Test
    void checkInRecordsArrivalAndHandoverWaitsForThePreviousCourtUser() {
        var start = store.now().minusMinutes(2);
        long previous = fixtureBooking(start.minusHours(1), start, "checked_in", "in_use");
        long next = fixtureBooking(start, start.plusHours(1), "confirmed", "allocated");
        var arrival = bookings.checkIn(staff, branch, next);
        assertThat(arrival.status()).isEqualTo("checked_in");
        assertThat(arrival.courts().getFirst().allocationStatus()).isEqualTo("allocated");
        assertThatThrownBy(() -> bookings.startCourtUse(staff, branch, next))
                .isInstanceOfSatisfying(ContractException.class, error -> assertThat(error.code()).isEqualTo("COURT_NOT_READY"));
        bookings.checkOut(staff, branch, previous);
        var handedOver = bookings.startCourtUse(staff, branch, next);
        assertThat(handedOver.courts().getFirst().allocationStatus()).isEqualTo("in_use");
        var replay = bookings.startCourtUse(staff, branch, next);
        assertThat(replay.history().stream().filter(event -> "court_use_started".equals(event.eventKind()))).hasSize(1);
    }

    private BookingRequest request(LocalDate date) {
        return new BookingRequest(Long.toString(branch), type, date, "18:00", "19:00", 1,
                "at_venue", UUID.randomUUID().toString(), null);
    }

    private RecurringRequest seriesRequest(LocalDate first, LocalDate last, String start, String end) {
        return new RecurringRequest(Long.toString(branch), type, 1, first, last,
                List.of(new WeeklySlot(first.getDayOfWeek().getValue(), start, end)), UUID.randomUUID().toString());
    }

    private long account(String role, Long staffBranch, String phone) {
        return sql.queryForObject("""
                INSERT dbo.account (role,staff_branch_id,phone_normalized,password_hash,account_status)
                OUTPUT INSERTED.account_id VALUES (?,?,?,'inert-test-fixture','active')
                """, Long.class, role, staffBranch, phone);
    }

    private long fixtureBooking(LocalDateTime start, LocalDateTime end, String status, String allocationStatus) {
        long booking = sql.queryForObject("""
                INSERT dbo.booking (branch_id,court_type_id,customer_account_id,source_kind,requested_court_count,
                    starts_at,ends_at,booking_status,collection_mode)
                OUTPUT INSERTED.booking_id VALUES (?,?,?,'online',1,?,?,?,'at_venue')
                """, Long.class, branch, Long.parseLong(type), customer.accountId(), start, end, status);
        sql.update("""
                INSERT dbo.court_allocation (court_id,booking_id,starts_at,ends_at,allocation_status)
                VALUES (?,?,?,?,?)
                """, court, booking, start, end, allocationStatus);
        sql.update("""
                INSERT dbo.orders (branch_id,booking_id,customer_account_id,order_kind,order_status,amount_due,currency,created_at)
                VALUES (?,?,?,'principal','collected',100000,'VND',SYSUTCDATETIME())
                """, branch, booking, customer.accountId());
        return booking;
    }
}
