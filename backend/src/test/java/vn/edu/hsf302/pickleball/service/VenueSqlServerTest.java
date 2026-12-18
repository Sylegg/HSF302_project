package vn.edu.hsf302.pickleball.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static vn.edu.hsf302.pickleball.support.VenueValidation.id;
import static vn.edu.hsf302.pickleball.support.VenueValidation.page;
import static vn.edu.hsf302.pickleball.support.VenueValidation.slot;

import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.VenueApi.*;
import vn.edu.hsf302.pickleball.dto.VenueSlot;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;

@SpringBootTest(properties = {
        "spring.datasource.url=${DB_TEST_URL}",
        "spring.datasource.username=${DB_TEST_USER:}",
        "spring.datasource.password=${DB_TEST_PASSWORD:}"
})
@org.springframework.test.context.ActiveProfiles("dev")
@EnabledIfEnvironmentVariable(named = "DB_TEST_URL",
        matches = "(?i)jdbc:sqlserver://[^;]*;(?:(?!database(?:Name)?=)[^;]+;)*"
                + "databaseName=HSF302_Foundation_Test(?:;(?!(?:database(?:Name)?=))[^;]+)*;?")
class VenueSqlServerTest {
    private static final LocalDate DAY = LocalDate.of(2030, 1, 2);
    @Autowired JdbcTemplate sql;
    @Autowired PlatformTransactionManager manager;
    @Autowired VenueConfigurationService config;
    @Autowired VenueOperationsService ops;
    @Autowired VenueCatalogService catalog;
    @Autowired Pricing pricing;
    @Autowired CourtSchedule schedule;
    @Autowired AccountRepository accounts;

    private long branch;
    private long foreignBranch;
    private long type;
    private long court;
    private long staff;
    private Long service;
    private Long secondType;
    private Long tournament;
    private TransactionTemplate tx;

    @BeforeEach
    void setUp() {
        if (!"HSF302_Foundation_Test".equals(sql.queryForObject("SELECT DB_NAME()", String.class))) {
            throw new IllegalStateException("Explicit Foundation test database required");
        }
        tx = new TransactionTemplate(manager);
        branch = id(config.saveBranch(null, new BranchRequest("TV2 " + UUID.randomUUID(), "active")).branchId());
        foreignBranch = id(config.saveBranch(null, new BranchRequest("TV2 other", "active")).branchId());
        type = id(config.saveCourtType(null, new CourtTypeRequest("TV2 court", null)).courtTypeId());
        config.saveHours(branch, new HoursRequest(List.of(new Hour(DAY.getDayOfWeek().getValue(), "07:00", "22:00"))));
        court = id(config.saveCourt(branch, null, new CourtRequest(Long.toString(type), "TV2-1", "active")).courtId());
        staff = sql.queryForObject("""
                INSERT dbo.account (role,staff_branch_id,phone_normalized,password_hash,account_status)
                OUTPUT INSERTED.account_id VALUES ('staff',?,?, 'inert-test-value','active')
                """, Long.class, branch, "tv2-" + UUID.randomUUID().toString().substring(0, 12));
    }

    @AfterEach
    void cleanFixture() {
        if (branch == 0) return;
        tx.executeWithoutResult(status -> {
            var maintenance = sql.queryForList("""
                    SELECT DISTINCT a.maintenance_id FROM dbo.court_allocation a
                    JOIN dbo.court c ON c.court_id=a.court_id WHERE c.branch_id=? AND a.maintenance_id IS NOT NULL
                    """, Long.class, branch);
            sql.update("DELETE FROM dbo.court_allocation WHERE court_id IN (SELECT court_id FROM dbo.court WHERE branch_id=?)", branch);
            for (long id : maintenance) sql.update("DELETE FROM dbo.maintenance WHERE maintenance_id=?", id);
            sql.update("DELETE FROM dbo.booking WHERE branch_id=?", branch);
            if (tournament != null) {
                sql.update("DELETE FROM dbo.tournament_matches WHERE tournament_id=?", tournament);
                sql.update("DELETE FROM dbo.tournament WHERE tournament_id=?", tournament);
            }
            if (staff != 0) sql.update("DELETE FROM dbo.account WHERE account_id=?", staff);
            sql.update("DELETE FROM dbo.branch_service_offering WHERE branch_id IN (?,?)", branch, foreignBranch);
            if (service != null) sql.update("DELETE FROM dbo.service WHERE service_id=?", service);
            sql.update("DELETE FROM dbo.pricing_rule WHERE branch_id=?", branch);
            sql.update("DELETE FROM dbo.operating_hours WHERE branch_id=?", branch);
            sql.update("DELETE FROM dbo.court WHERE branch_id=?", branch);
            if (type != 0) sql.update("DELETE FROM dbo.court_type WHERE court_type_id=?", type);
            if (secondType != null) sql.update("DELETE FROM dbo.court_type WHERE court_type_id=?", secondType);
            sql.update("DELETE FROM dbo.branch WHERE branch_id IN (?,?)", branch, foreignBranch);
        });
    }

    @Test
    void priceRejectsOverlapAndMissingAndCatalogScopesPrice() {
        config.savePrice(branch, null, rule("08:00", "08:30", "10.5"));
        assertThatThrownBy(() -> pricing.quote(branch, type, slot(DAY, "08:00", "09:00"), 1))
                .isInstanceOf(ContractException.class);
        config.savePrice(branch, null, rule("08:30", "09:00", "20.49"));
        assertThatThrownBy(() -> config.savePrice(branch, null, rule("08:00", "09:00", "15")))
                .isInstanceOf(ContractException.class);
        assertThatThrownBy(() -> config.savePrice(branch, null, rule("09:00", "09:30", "0")))
                .isInstanceOf(ContractException.class);
        assertThat(pricing.quote(branch, type, slot(DAY, "08:00", "09:00"), 1).total()).isEqualByComparingTo("31");
        assertThat(config.prices(branch, page(0, 1)).totalItems()).isEqualTo(2);
        service = id(catalog.saveService(null, new ServiceRequest("TV2 Water", "sale", "bottle")).serviceId());
        long offering = id(catalog.saveOffering(branch, new OfferingRequest(service.toString(), "20.5", "available")).offeringId());
        assertThat(catalog.findAvailableOffering(branch, offering).orElseThrow().unitPrice()).isEqualByComparingTo("20.5");
        assertThat(catalog.findAvailableOffering(foreignBranch, offering)).isEmpty();
        catalog.saveOffering(branch, new OfferingRequest(service.toString(), "21", "unavailable"));
        assertThat(catalog.findAvailableOffering(branch, offering)).isEmpty();
        assertThat(catalog.offerings(branch, page(0, 20)).items()).hasSize(1);
        var offeringView = catalog.offerings(branch, page(0, 20)).items().getFirst();
        assertThat(offeringView.serviceName()).isEqualTo("TV2 Water");
        assertThat(offeringView.serviceKind()).isEqualTo("sale");
        assertThat(offeringView.unitLabel()).isEqualTo("bottle");
    }

    @Test
    void twoBranchesUseTheirOwnHoursPricesAndServiceOfferings() {
        var nearDay = sql.queryForObject("SELECT CONVERT(date, DATEADD(hour, 7, SYSUTCDATETIME()))",
                (row, index) -> row.getObject(1, LocalDate.class)).plusDays(1);
        var day = nearDay.getDayOfWeek().getValue();
        var group = day <= 5 ? "weekday" : "weekend";
        var guest = new Actor(0, "guest", null);
        var sharedSlot = slot(nearDay, "09:00", "10:00");
        tx.executeWithoutResult(transaction -> {
            transaction.setRollbackOnly();
            config.saveHours(branch, new HoursRequest(List.of(new Hour(day, "07:00", "12:00"))));
            config.saveHours(foreignBranch, new HoursRequest(List.of(new Hour(day, "09:00", "15:00"))));
            config.saveCourt(foreignBranch, null, new CourtRequest(Long.toString(type), "TV2-other", "active"));
            config.savePrice(branch, null, new PriceRequest(Long.toString(type), group, "08:00", "10:00",
                    nearDay, null, "40000"));
            config.savePrice(foreignBranch, null, new PriceRequest(Long.toString(type), group, "09:00", "10:00",
                    nearDay, null, "55000"));
            var rental = catalog.saveService(null, new ServiceRequest("TV2 branch rental", "rental", "racket"));
            var firstOffer = catalog.saveOffering(branch, new OfferingRequest(rental.serviceId(), "20000", "available"));
            var secondOffer = catalog.saveOffering(foreignBranch, new OfferingRequest(rental.serviceId(), "35000", "available"));

            assertThat(ops.availability(guest, branch, type, sharedSlot, 1, null, null, null).quote().total())
                    .isEqualTo("80000");
            assertThat(ops.availability(guest, foreignBranch, type, sharedSlot, 1, null, null, null).quote().total())
                    .isEqualTo("110000");
            assertThat(ops.courtCapacity(guest, branch, type, slot(nearDay, "08:00", "09:00"), 1).available()).isTrue();
            assertThat(catalog.findAvailableOffering(branch, id(firstOffer.offeringId())).orElseThrow().unitPrice())
                    .isEqualByComparingTo("20000");
            assertThat(catalog.findAvailableOffering(foreignBranch, id(secondOffer.offeringId())).orElseThrow().unitPrice())
                    .isEqualByComparingTo("35000");
            assertThat(catalog.findAvailableOffering(foreignBranch, id(firstOffer.offeringId()))).isEmpty();
            assertThatThrownBy(() -> ops.courtCapacity(guest, foreignBranch, type, slot(nearDay, "08:00", "09:00"), 1))
                    .isInstanceOf(ContractException.class).hasMessage("Khoảng yêu cầu nằm ngoài giờ hoạt động.");
        });
    }

    @Test
    void sharedScheduleRejectsBothSelectorsForWrongBookingType() {
        secondType = id(config.saveCourtType(null, new CourtTypeRequest("Different TV2 type", null)).courtTypeId());
        long wrong = id(config.saveCourt(branch, null,
                new CourtRequest(secondType.toString(), "TV2-WRONG", "active")).courtId());
        var slot = slot(DAY, "08:00", "09:00");
        for (var selection : List.of(new CourtSchedule.ByType(secondType, 1),
                new CourtSchedule.SpecificCourts(List.of(court, wrong)))) {
            assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
                var decision = schedule.lock(branch, List.of(selection));
                schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot,
                        new CourtSchedule.Booking(booking(slot, false), false), selection)));
            })).isInstanceOfSatisfying(ContractException.class,
                    error -> assertThat(error.code()).isEqualTo("VALIDATION_FAILED"));
        }
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(1);
        assertThat(schedule.availability(branch, secondType, slot).count()).isEqualTo(1);
    }

    @Test
    void matchAndMaintenanceShareTheSameScheduleUntilRelease() {
        var slot = slot(DAY, "08:00", "09:00");
        var specific = new CourtSchedule.SpecificCourts(List.of(court));
        long allocation = tx.execute(status -> {
            var decision = schedule.lock(branch, List.of(specific));
            tournament = sql.queryForObject("""
                    INSERT dbo.tournament (branch_id,created_by_account_id,team_capacity,tournament_status)
                    OUTPUT INSERTED.tournament_id VALUES (?,?,4,'registration_closed')
                    """, Long.class, branch, staff);
            sql.update("""
                    INSERT dbo.tournament_matches (tournament_id,match_no,round_no,match_status)
                    VALUES (?,1,1,'scheduled')
                    """, tournament);
            return schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot,
                    new CourtSchedule.Match(tournament, 1), specific))).getFirst();
        });
        assertThatThrownBy(() -> ops.scheduleMaintenance(operator(), branch, maintenance("08:00", "09:00", court)))
                .isInstanceOfSatisfying(ContractException.class,
                        error -> assertThat(error.code()).isEqualTo("SCHEDULE_CONFLICT"));
        assertThatThrownBy(() -> config.saveHours(branch, new HoursRequest(List.of())))
                .isInstanceOfSatisfying(ContractException.class,
                        error -> assertThat(error.getMessage()).contains("Trận 1 của giải #" + tournament, "TV2-1"));
        tx.executeWithoutResult(status -> schedule.release(schedule.lock(branch, List.of(specific)), List.of(allocation)));
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(1);
        assertThat(ops.scheduleMaintenance(operator(), branch, maintenance("08:00", "09:00", court)).status())
                .isEqualTo("scheduled");
    }

    @Test
    void rollsBackEarlierAllocationInConflictingBatchAndIgnoresExpiredHold() {
        var slot = slot(DAY, "08:00", "09:00");
        var byTwo = new CourtSchedule.ByType(type, 2);
        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            var decision = schedule.lock(branch, List.of(byTwo));
            schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot,
                    new CourtSchedule.Booking(booking(slot, false), false), byTwo)));
        })).isInstanceOf(ContractException.class);
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(1);
        long second = id(config.saveCourt(branch, null,
                new CourtRequest(Long.toString(type), "TV2-2", "active")).courtId());
        var specific = new CourtSchedule.SpecificCourts(List.of(second, court));
        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            var decision = schedule.lock(branch, List.of(specific));
            var booking = new CourtSchedule.Booking(booking(slot, false), false);
            schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot, booking, specific),
                    new CourtSchedule.CourtPlan(slot(DAY, "08:30", "09:30"), booking, specific)));
        })).isInstanceOf(ContractException.class);
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(2);

        var typeOne = new CourtSchedule.ByType(type, 1);
        var alloc = tx.execute(status -> {
            var decision = schedule.lock(branch, List.of(typeOne));
            assertThat(decision.onlineHoldUntil(slot)).isEqualTo(decision.nowUtc().plusMinutes(15));
            var nearStart = VenueSlot.local(decision.nowUtc().plusMinutes(3));
            var nearSlot = new VenueSlot(nearStart, nearStart.plusMinutes(1));
            assertThat(decision.onlineHoldUntil(nearSlot)).isEqualTo(nearSlot.utcStart());
            return schedule.checkAndAllocate(decision, List.of(new CourtSchedule.CourtPlan(slot,
                    new CourtSchedule.Booking(booking(slot, true), true), typeOne))).getFirst();
        });
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(1);
        sql.update("UPDATE dbo.court_allocation SET hold_expires_at=DATEADD(second,-1,SYSUTCDATETIME()) WHERE allocation_id=?", alloc);
        assertThat(schedule.availability(branch, type, slot).count()).isEqualTo(2);
    }

    private Actor operator() { return new Actor(staff, "staff", branch); }

    private PriceRequest rule(String start, String end, String amount) {
        return new PriceRequest(Long.toString(type), "weekday", start, end, DAY, null, amount);
    }

    private MaintenanceRequest maintenance(String start, String end, long id) {
        return new MaintenanceRequest(List.of(Long.toString(id)), DAY, start, end, "TV2 maintenance");
    }

    private long booking(VenueSlot slot, boolean online) {
        return sql.queryForObject("""
                INSERT dbo.booking (branch_id,court_type_id,source_kind,requested_court_count,starts_at,ends_at,
                    booking_status,collection_mode)
                OUTPUT INSERTED.booking_id VALUES (?,?,'online',1,?,?,?,?)
                """, Long.class, branch, type, slot.utcStart(), slot.utcEnd(),
                online ? "held" : "confirmed", online ? "online" : "at_venue");
    }

    private static void await(CountDownLatch latch) {
        try {
            if (!latch.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Test synchronization timed out");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
