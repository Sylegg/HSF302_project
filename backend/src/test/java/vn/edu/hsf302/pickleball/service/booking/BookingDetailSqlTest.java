package vn.edu.hsf302.pickleball.service.booking;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import static org.mockito.Mockito.*;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.entity.booking.*;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.booking.BookingHistoryRepository;
import vn.edu.hsf302.pickleball.service.CourtSchedule;
import vn.edu.hsf302.pickleball.service.booking.port.OrderBookingPort;
import vn.edu.hsf302.pickleball.service.booking.port.LoyaltyEventPort;
import vn.edu.hsf302.pickleball.repository.booking.BookingOperationsRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingReadRepository;
import vn.edu.hsf302.pickleball.repository.booking.BookingRequestRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=none",
        "booking.simulated-payment.enabled=true",
        "REFUND_PAYOUT_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "spring.datasource.url=${DB_TEST_URL}",
        "spring.datasource.username=${DB_TEST_USER:}",
        "spring.datasource.password=${DB_TEST_PASSWORD:}"
})
@EnabledIfEnvironmentVariable(named = "DB_TEST_URL",
        matches = "(?i)jdbc:sqlserver://[^;]*;(?:(?!database(?:Name)?=)[^;]+;)*"
                + "databaseName=HSF302_Foundation_Test(?:;(?!(?:database(?:Name)?=))[^;]+)*;?")
@EnabledIfSystemProperty(named="booking.detail.sql",matches="true")
class BookingDetailSqlTest {
    @Autowired JdbcTemplate db;
    @Autowired BookingReadRepository views;
    @Autowired BookingOperationsRepository operations;
    @Autowired BookingRequestRepository requests;
    @Autowired PlatformTransactionManager transactions;

    @Test
    void requestLockExcludesAnotherConnectionUntilRollback() {
        var tx = new TransactionTemplate(transactions);
        tx.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        var key = java.util.UUID.randomUUID();
        tx.executeWithoutResult(owner -> {
            owner.setRollbackOnly();
            assertThat(requests.acquireLock(1, key)).isNotNegative();
            tx.executeWithoutResult(other -> {
                other.setRollbackOnly();
                assertThat(db.queryForObject("SELECT APPLOCK_TEST('public', ?, 'Exclusive', 'Session')",
                        Integer.class, "booking-request:1:" + key)).isZero();
            });
        });
        tx.executeWithoutResult(next -> {
            next.setRollbackOnly();
            assertThat(requests.acquireLock(1, key)).isNotNegative();
        });
    }

    @Test
    void showsOnlyBookedHourAndPostedReceipts() {
        assertThat(db.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("HSF302_Foundation_Test");
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            tx.setRollbackOnly();
            // Legacy local test catalogs predate the coach profile fields. Apply V6 only inside this rollback.
            if (db.queryForObject("SELECT COL_LENGTH('dbo.coach','bio')",Integer.class)==null) {
                try {
                    var migration=java.nio.file.Path.of("src/main/resources/db/migration/V6__coach_portal.sql");
                    for (var batch:java.nio.file.Files.readString(migration).split("(?m)^GO\\s*$")) db.execute(batch);
                } catch (java.io.IOException ex) { throw new IllegalStateException(ex); }
            }
            if (db.queryForObject("SELECT COL_LENGTH('dbo.coach_reservation','ended_at')",Integer.class)==null)
                db.execute("ALTER TABLE dbo.coach_reservation ADD ended_at datetime2(3) NULL");
            long booking=db.queryForObject("""
                SET NOCOUNT ON;
                DECLARE @coach bigint=(SELECT MIN(coach_id) FROM dbo.coach);
                DECLARE @branch bigint=(SELECT branch_id FROM dbo.coach WHERE coach_id=@coach);
                INSERT dbo.booking(branch_id,court_type_id,source_kind,requested_court_count,starts_at,ends_at,booking_status,collection_mode)
                SELECT @branch,MIN(court_type_id),'online',1,'20980101 01:00','20980101 03:00','held','online' FROM dbo.court_type;
                DECLARE @b bigint=SCOPE_IDENTITY();
                INSERT dbo.coach_reservation(coach_id,booking_id,starts_at,ends_at,reservation_status,hold_expires_at,hourly_price_snapshot,confirmed_fee)
                VALUES (@coach,@b,'20980101 02:00','20980101 03:00','held','20980101 00:00',1000000,1000000);
                INSERT dbo.orders(branch_id,booking_id,order_kind,order_status,amount_due,currency,created_at)
                VALUES (@branch,@b,'principal','awaiting_collection',1180000,'VND',SYSUTCDATETIME());
                SELECT @b;
                """,Long.class);
            db.execute("SET NOCOUNT OFF");
            assertTrue(views.payments(booking).isEmpty());
            assertTrue(views.coachSessions(-1).isEmpty());
            var sessions=views.coachSessions(booking);
            assertEquals(1,sessions.size());
            var c=sessions.getFirst();
            assertEquals(Instant.parse("2098-01-01T02:00:00Z"),c.startsAt());
            assertEquals(Instant.parse("2098-01-01T03:00:00Z"),c.endsAt());
            assertEquals("held",c.status());
            assertEquals("1000000",c.hourlyPrice());
            assertEquals("1000000",c.fee());
            db.execute("SAVE TRANSACTION beforeSwap");
            verifySwap(db,views,booking,Long.parseLong(c.reservationId()),Long.parseLong(c.coachId()));
            db.execute("ROLLBACK TRANSACTION beforeSwap");
            db.update("""
                INSERT dbo.financial_transaction(flow_kind,currency,verification_status,reconciliation_status,
                    provider_scope,amount_observed,recorded_at)
                VALUES('receipt','VND','verified','reconciled','vnpay',1180000,SYSUTCDATETIME());
                INSERT dbo.order_collection SELECT order_id,SCOPE_IDENTITY(),SYSUTCDATETIME() FROM dbo.orders WHERE booking_id=?;
                """,booking);
            var receipts=views.payments(booking);
            assertEquals(1,receipts.size());
            assertEquals("1180000",receipts.getFirst().amount());
            assertEquals("vnpay",receipts.getFirst().method());
            assertTrue(views.payments(-1).isEmpty());
            verifyEarlyEnd(db,views,booking,Long.parseLong(c.reservationId()));
        });
    }

    private void verifySwap(JdbcTemplate db,BookingReadRepository views,long id,long rid,long old) {
        if (db.queryForObject("SELECT COL_LENGTH('dbo.coach','share_pct')",Integer.class)==null)
            db.execute("ALTER TABLE dbo.coach ADD share_pct decimal(5,2) NOT NULL DEFAULT 70");
        if (db.queryForObject("SELECT COL_LENGTH('dbo.coach_reservation','share_snapshot')",Integer.class)==null)
            db.execute("ALTER TABLE dbo.coach_reservation ADD share_snapshot decimal(5,2)");
        long branch=db.queryForObject("SELECT branch_id FROM dbo.booking WHERE booking_id=?",Long.class,id);
        long order=db.queryForObject("SELECT order_id FROM dbo.orders WHERE booking_id=?",Long.class,id);
        var start=LocalDateTime.parse("2098-01-01T01:00:00");
        var actor=new Actor(db.queryForObject("SELECT MIN(account_id) FROM dbo.account",Long.class),"admin",null);
        var booking=spy(new Booking(branch,1,SourceKind.ONLINE,CollectionMode.ONLINE,1,start,start.plusHours(2),BookingStatus.CONFIRMED));
        doReturn(id).when(booking).getId();
        booking.priceTotal(java.math.BigDecimal.valueOf(1180000));
        var repo=mock(vn.edu.hsf302.pickleball.repository.booking.BookingRepository.class);
        when(repo.findById(id)).thenReturn(java.util.Optional.of(booking));
        when(repo.findByIdForUpdate(id)).thenReturn(java.util.Optional.of(booking));
        var courts=mock(CourtSchedule.class);
        var decision=mock(CourtSchedule.Decision.class);
        when(courts.lock(eq(branch),anyList())).thenReturn(decision);
        when(decision.nowUtc()).thenReturn(start.minusDays(1));
        var schedule=new vn.edu.hsf302.pickleball.service.coach.CoachSchedule(db,repo,courts,mock(jakarta.persistence.EntityManager.class));
        db.update("UPDATE dbo.coach_reservation SET reservation_status='confirmed',hold_expires_at=NULL WHERE booking_id=?",id);
        schedule.addOrderLine(order,new vn.edu.hsf302.pickleball.service.coach.CoachSchedule.Reservation(rid,java.math.BigDecimal.valueOf(1000000)));
        long replacement=db.queryForObject("""
                INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price,share_pct)
                OUTPUT inserted.coach_id VALUES (?,N'Test swap','active',600000,65)
                """,Long.class,branch);
        var rate=java.math.BigDecimal.valueOf(600000);
        assertThrows(ContractException.class,()->schedule.swap(actor,branch,id,rid,old,replacement,rate));
        assertEquals(String.valueOf(old),views.coachSessions(id).getFirst().coachId());
        db.update("INSERT dbo.coach_availability(coach_id,weekday,starts_at,ends_at) VALUES (?,?,'08:00','11:00')",
                replacement,start.getDayOfWeek().getValue());
        assertThrows(ContractException.class,()->schedule.attach(actor,branch,id,replacement,
                new vn.edu.hsf302.pickleball.dto.booking.BookingApi.CoachSlotRequest(null,java.time.LocalTime.of(9,0),java.time.LocalTime.of(10,0))));
        db.update("UPDATE dbo.orders SET order_status='collected' WHERE order_id=?",order);
        assertTrue(views.coachSessions(id).getFirst().samePriceOnly());
        assertThrows(ContractException.class,()->schedule.swap(actor,branch,id,rid,old,replacement,rate));
        db.update("UPDATE dbo.orders SET order_status='awaiting_collection' WHERE order_id=?",order);
        schedule.swap(actor,branch,id,rid,old,replacement,rate);
        assertEquals(780000,booking.getConfirmedTotal().intValueExact());
        assertEquals(780000,db.queryForObject("SELECT amount_due FROM dbo.orders WHERE order_id=?",Integer.class,order));
        assertEquals(600000,db.queryForObject("SELECT line_amount FROM dbo.order_item WHERE order_id=?",Integer.class,order));
        assertEquals(65,db.queryForObject("SELECT share_snapshot FROM dbo.coach_reservation WHERE booking_id=?",Integer.class,id));
        assertThrows(ContractException.class,()->schedule.swap(actor,branch,id,rid,old,replacement,rate));
        db.update("UPDATE dbo.orders SET order_status='collected' WHERE order_id=?",order);
        long same=db.queryForObject("""
                INSERT dbo.coach(branch_id,name,coach_status,current_hourly_price,share_pct)
                OUTPUT inserted.coach_id VALUES (?,N'Test equal','active',600000,75)
                """,Long.class,branch);
        db.update("INSERT dbo.coach_availability(coach_id,weekday,starts_at,ends_at) VALUES (?,?,'08:00','11:00')",
                same,start.getDayOfWeek().getValue());
        schedule.swap(actor,branch,id,rid,replacement,same,rate);
        assertEquals(String.valueOf(same),views.coachSessions(id).getFirst().coachId());
        assertEquals(780000,db.queryForObject("SELECT amount_due FROM dbo.orders WHERE order_id=?",Integer.class,order));
    }

    private void verifyEarlyEnd(JdbcTemplate db,BookingReadRepository views,long id,long rid) {
        long branch=db.queryForObject("SELECT branch_id FROM dbo.booking WHERE booking_id=?",Long.class,id);
        var start=LocalDateTime.parse("2098-01-01T01:00:00");
        var actor=new Actor(1L,"admin",null);
        var booking=spy(new Booking(branch,1,SourceKind.ONLINE,CollectionMode.ONLINE,1,start,start.plusHours(2),BookingStatus.CONFIRMED));
        doReturn(id).when(booking).getId();
        booking.markCheckedIn(start);
        var decision=mock(CourtSchedule.Decision.class);
        var schedule=mock(CourtSchedule.class);
        var service=spy(new BookingService(null,mock(BookingHistoryRepository.class),null,null,schedule,null,null,
                mock(OrderBookingPort.class),null,mock(LoyaltyEventPort.class),mock(BookingViews.class),operations,null,null,false,null));
        doReturn(new BookingService.Locked(booking,decision,List.of())).when(service).lock(id,List.of());
        when(decision.nowUtc()).thenReturn(start.plusMinutes(70));
        db.update("UPDATE dbo.coach_reservation SET reservation_status='confirmed',hold_expires_at=NULL WHERE booking_id=?",id);
        assertThrows(ContractException.class,()->service.checkOut(actor,branch,id));
        assertThrows(ContractException.class,()->service.endCoach(actor,branch,id,rid));
        db.update("""
                INSERT dbo.court_allocation(court_id,booking_id,starts_at,ends_at,allocation_status)
                SELECT TOP 1 c.court_id,b.booking_id,b.starts_at,b.ends_at,'in_use'
                FROM dbo.booking b JOIN dbo.court c ON c.branch_id=b.branch_id WHERE b.booking_id=?
                """,id);
        assertThrows(ContractException.class,()->service.endCoach(actor,branch,id,rid+1));
        service.endCoach(actor,branch,id,rid);
        assertEquals(BookingStatus.CHECKED_IN,booking.getStatus());
        assertThrows(ContractException.class,()->service.endCoach(actor,branch,id,rid));
        when(decision.nowUtc()).thenReturn(start.plusMinutes(85));
        service.checkOut(actor,branch,id);
        assertEquals(BookingStatus.COMPLETED,booking.getStatus());
        assertEquals(Instant.parse("2098-01-01T02:10:00Z"),views.coachSessions(id).getFirst().endedAt());
    }
}
