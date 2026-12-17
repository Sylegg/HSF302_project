package vn.edu.hsf302.pickleball.service.coach;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;
import vn.edu.hsf302.pickleball.repository.venue.VenueStore;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hsf302.pickleball.exception.ContractException;

class CoachPayrollTest {
    @Test
    @EnabledIfSystemProperty(named="payroll.sql",matches="true")
    void monthlyStatementAndPayment() {
        var ds=new DriverManagerDataSource("jdbc:sqlserver://localhost;databaseName=HSF302_Foundation_Test;integratedSecurity=true;encrypt=true;trustServerCertificate=true");
        var db=new JdbcTemplate(ds);
        var service=new CoachPayroll(db);
        new TransactionTemplate(new DataSourceTransactionManager(ds)).executeWithoutResult(tx->{
            tx.setRollbackOnly();
            if (db.queryForObject("SELECT OBJECT_ID('dbo.coach_earnings')",Integer.class)==null) {
                try {
                    for(var sql:Files.readString(Path.of("src/main/resources/db/migration/V10__coach_payroll.sql")).split("(?m)^GO\\s*$"))
                        db.execute(sql);
                } catch(java.io.IOException ex) { throw new IllegalStateException(ex); }
            }
            if (db.queryForObject("SELECT COL_LENGTH('dbo.coach_reservation','ended_at')",Integer.class)==null) {
                try {
                    for(var sql:Files.readString(Path.of("src/main/resources/db/migration/V12__coach_session_time.sql")).split("(?m)^GO\\s*$"))
                        db.execute(sql);
                } catch(java.io.IOException ex) { throw new IllegalStateException(ex); }
            }
            long coach=db.queryForObject("SELECT MIN(coach_id) FROM dbo.coach",Long.class);
            long actor=db.queryForObject("SELECT MIN(account_id) FROM dbo.account WHERE role='admin'",Long.class);
            long rid=fixture(db,coach);
            var month=YearMonth.of(2018,1);
            var expected=BigDecimal.valueOf(420000);
            var day=month.atDay(1);
            var preview=java.util.Map.of(rid,expected);
            long booking=db.queryForObject("SELECT booking_id FROM dbo.coach_reservation WHERE coach_reservation_id=?",Long.class,rid);
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,rid));
            var portal=new CoachPortal(db);
            db.update("INSERT dbo.booking_history(booking_id,event_kind,happened_at) VALUES (?,'created',SYSUTCDATETIME())",booking);
            assertTrue(portal.updates(coach).stream().noneMatch(row->String.valueOf(booking).equals(row.get("booking"))));
            db.update("UPDATE dbo.booking SET collection_mode='at_venue' WHERE booking_id=?",booking);
            assertTrue(portal.updates(coach).stream().anyMatch(row->String.valueOf(booking).equals(row.get("booking")) && "created".equals(row.get("kind"))));
            db.update("INSERT dbo.booking_history(booking_id,event_kind,happened_at) VALUES (?,'confirmed',SYSUTCDATETIME())",booking);
            assertTrue(portal.updates(coach).stream().anyMatch(row->String.valueOf(booking).equals(row.get("booking"))));
            assertFalse(portal.updates(-1).stream().anyMatch(row->String.valueOf(booking).equals(row.get("booking"))));
            var invalid=session(service,coach,month,rid);
            assertEquals("invalid",invalid.get("timeIssue"));
            assertEquals(420000,((Number)invalid.get("forecast")).intValue());
            assertNull(invalid.get("suggested"));
            assertNotNull(invalid.get("orderId"));
            db.update("UPDATE dbo.coach_reservation SET reservation_status='confirmed' WHERE coach_reservation_id=?",rid);
            assertEquals(1,session(service,coach,month,rid).get("overdue"));
            assertNull(session(service,coach,month,rid).get("earned"));
            db.update("UPDATE dbo.coach_reservation SET reservation_status='completed' WHERE coach_reservation_id=?",rid);
            db.update("UPDATE dbo.booking SET checked_in_at=starts_at,checked_out_at=ends_at WHERE booking_id=?",booking);
            db.update("INSERT dbo.booking_history(booking_id,event_kind,happened_at) SELECT booking_id,'court_use_started',starts_at FROM dbo.booking WHERE booking_id=?",booking);
            db.update("UPDATE dbo.coach_reservation SET ended_at=DATEADD(minute,40,starts_at) WHERE coach_reservation_id=?",rid);
            db.update("UPDATE dbo.booking SET booking_status='checked_in',checked_out_at=NULL WHERE booking_id=?",booking);
            var early=session(service,coach,month,rid);
            assertEquals(40,early.get("minutes"));
            assertEquals(0,early.get("done"));
            assertNull(early.get("earned"));
            assertEquals(40,portal.stats(coach,day,day,"day").getFirst().get("minutes"));
            db.update("UPDATE dbo.booking SET booking_status='completed',checked_out_at=ends_at WHERE booking_id=?",booking);
            var partial=session(service,coach,month,rid);
            assertEquals(186667,((Number)partial.get("suggested")).intValue());
            assertNotNull(partial.get("actualStart"));
            assertEquals(40,db.queryForObject("SELECT actualMinutes FROM dbo.coach_earnings WHERE rid=?",Integer.class,rid));
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,rid));
            assertThrows(ContractException.class,()->service.close(coach,actor,day,expected,preview,java.util.List.of()));
            db.update("UPDATE dbo.coach_reservation SET ended_at=ends_at WHERE coach_reservation_id=?",rid);
            service.request(coach,null,BigDecimal.valueOf(500000),"test");
            var request=db.queryForObject("SELECT MAX(id) FROM dbo.coach_request WHERE coach_id=?",Long.class,coach);
            service.decide(coach,actor,request,"approved","test");
            db.update("UPDATE dbo.coach SET share_pct=50 WHERE coach_id=?",coach);
            db.update("UPDATE dbo.coach_reservation SET share_snapshot=NULL WHERE coach_reservation_id=?",rid);
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,rid));
            db.update("UPDATE dbo.coach_reservation SET share_snapshot=70,reservation_status='cancelled' WHERE coach_reservation_id=?",rid);
            assertEquals(0,db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",Integer.class,rid));
            db.update("UPDATE dbo.coach_reservation SET reservation_status='completed' WHERE coach_reservation_id=?",rid);
            assertThrows(ContractException.class,()->service.request(coach,rid+1,null,"wrong reservation"));
            verifyTransfer(db, actor, coach, rid, month);
            var checkpoint=tx.createSavepoint();
            long extra=fixture(db,coach);
            long other=fixture(db,coach);
            db.update("UPDATE dbo.coach_reservation SET starts_at=DATEADD(hour,17,starts_at),ends_at=DATEADD(hour,17,ends_at) WHERE coach_reservation_id=?",other);
            service.review(coach,actor,other,expected,"other day");
            var edit=new CoachPayroll.Adjustment(extra,expected,"checked",null);
            var nested=new TransactionTemplate(new DataSourceTransactionManager(ds));
            nested.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_NESTED);
            assertThrows(ContractException.class,()->nested.executeWithoutResult(inner->
                service.close(coach,actor,day,expected,preview,java.util.List.of(edit))));
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,extra));
            assertThrows(ContractException.class,()->service.close(coach,actor,day,expected,java.util.Map.of(other,expected),java.util.List.of()));
            assertThrows(ContractException.class,()->service.close(coach,actor,day.plusDays(1),expected,java.util.Map.of(other,expected),java.util.List.of(edit)));
            service.close(coach,actor,day,expected,preview,java.util.List.of());
            assertEquals(0,db.queryForObject("SELECT locked FROM dbo.coach_earnings WHERE rid=?",Integer.class,other));
            service.close(coach,actor,day,expected,java.util.Map.of(extra,expected),java.util.List.of(edit));
            var daily=(java.util.Map<?,?>)service.statement(coach,day,day);
            var batches=(java.util.List<?>)daily.get("batches");
            assertEquals(2,batches.size());
            assertEquals(day.toString(),((java.util.Map<?,?>)batches.getFirst()).get("workDay"));
            assertTrue(((java.util.List<?>)((java.util.Map<?,?>)service.statement(coach,day.plusDays(1),day.plusDays(1))).get("batches")).isEmpty());
            tx.rollbackToSavepoint(checkpoint);
            service.roster(month);
            service.statement(coach,month.atDay(1),month.atEndOfMonth());
            assertThrows(ContractException.class,()->service.close(coach,actor,day,BigDecimal.ZERO,preview,java.util.List.of()));
            service.close(coach,actor,day,expected,preview,java.util.List.of());
            var batch=db.queryForObject("SELECT MAX(id) FROM dbo.coach_batch WHERE coach_id=?",Long.class,coach);
            assertThrows(ContractException.class,()->service.close(coach,actor,day,expected,preview,java.util.List.of()));
            service.request(coach,rid,null,"check");
            var held=session(service,coach,month,rid);
            assertNull(held.get("forecast"));
            assertEquals(420000,((Number)held.get("locked")).intValue());
            var roster=(java.util.List<?>)service.roster(month);
            var summary=roster.stream().map(o->(java.util.Map<?,?>)o).filter(row->String.valueOf(coach).equals(row.get("id"))).findFirst().orElseThrow();
            assertEquals(420000,((Number)summary.get("earned")).intValue());
            var details=(java.util.Map<?,?>)service.statement(coach,day,day);
            assertEquals(1,((java.util.Map<?,?>)((java.util.List<?>)details.get("batches")).getFirst()).get("blocked"));
            assertThrows(ContractException.class,()->service.settle(coach,actor,batch,"cash","test-001",null));
            service.decide(coach,actor,db.queryForObject("SELECT MAX(id) FROM dbo.coach_request WHERE coach_id=?",Long.class,coach),"resolved","ok");
            service.settle(coach,actor,batch,"cash","test-001",null);
            assertThrows(ContractException.class,()->service.settle(coach,actor,batch,"cash","test-002",null));
            db.update("""
                INSERT dbo.financial_transaction(flow_kind,currency,verification_status,reconciliation_status,recorded_at,original_collection_id,requested_refund_amount,payout_method)
                SELECT 'refund','VND','unverified','pending',SYSUTCDATETIME(),oc.financial_transaction_id,20000,'cash'
                FROM dbo.order_collection oc JOIN dbo.order_item i ON i.order_id=oc.order_id WHERE i.coach_reservation_id=?
                """,rid);
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,rid));
            assertThrows(ContractException.class,()->service.review(coach,actor,rid,BigDecimal.valueOf(400000),"open refund"));
            db.update("""
                UPDATE dbo.financial_transaction SET verification_status='verified',approved_by_account_id=?,approved_at=SYSUTCDATETIME(),
                evidence_reference='test',amount_observed=20000,completed_at=SYSUTCDATETIME()
                WHERE original_collection_id IN (SELECT oc.financial_transaction_id FROM dbo.order_collection oc
                JOIN dbo.order_item i ON i.order_id=oc.order_id WHERE i.coach_reservation_id=?)
                """,actor,rid);
            assertNull(db.queryForObject("SELECT earned FROM dbo.coach_earnings WHERE rid=?",BigDecimal.class,rid));
            service.review(coach,actor,rid,BigDecimal.valueOf(400000),"refund");
            assertEquals(-20000,db.queryForObject("SELECT earned-paid FROM dbo.coach_earnings WHERE rid=?",Integer.class,rid));
        });
    }

    private long fixture(JdbcTemplate db,long coach) {
        long rid=db.queryForObject("""
            SET NOCOUNT ON;
            DECLARE @branch bigint=(SELECT branch_id FROM dbo.coach WHERE coach_id=?);
            INSERT dbo.booking(branch_id,court_type_id,source_kind,requested_court_count,starts_at,ends_at,booking_status,collection_mode)
            SELECT @branch,MIN(court_type_id),'online',1,'20180101 01:00','20180101 02:30','completed','online' FROM dbo.court_type;
            DECLARE @b bigint=SCOPE_IDENTITY();
            INSERT dbo.coach_reservation(coach_id,booking_id,starts_at,ends_at,reservation_status,hourly_price_snapshot,confirmed_fee,share_snapshot)
            VALUES (?,@b,'20180101 01:00','20180101 02:30','completed',400000,600000,70);
            DECLARE @r bigint=SCOPE_IDENTITY();
            INSERT dbo.orders(branch_id,booking_id,order_kind,order_status,amount_due,currency,created_at)
            VALUES (@branch,@b,'principal','completed',600000,'VND',SYSUTCDATETIME());
            DECLARE @o bigint=SCOPE_IDENTITY();
            INSERT dbo.order_item(order_id,item_kind,coach_reservation_id,quantity,unit_price,line_amount,fulfillment_status)
            VALUES(@o,'coach_fee',@r,1,600000,600000,'fulfilled');
            INSERT dbo.financial_transaction(flow_kind,currency,verification_status,reconciliation_status,recorded_at)
            VALUES('receipt','VND','verified','reconciled',SYSUTCDATETIME());
            INSERT dbo.order_collection VALUES(@o,SCOPE_IDENTITY(),SYSUTCDATETIME());
            SELECT @r;
            """,Long.class,coach,coach);
        db.execute("SET NOCOUNT OFF");
        return rid;
    }

    private java.util.Map<?,?> session(CoachPayroll service,long coach,YearMonth month,long rid) {
        var statement=(java.util.Map<?,?>)service.statement(coach,month.atDay(1),month.atEndOfMonth());
        return ((java.util.List<?>)statement.get("sessions")).stream().map(o->(java.util.Map<?,?>)o)
            .filter(row->String.valueOf(rid).equals(row.get("id"))).findFirst().orElseThrow();
    }

    private void verifyTransfer(JdbcTemplate db,long actor,long coach,long rid,YearMonth month) {
        if (db.queryForObject("SELECT OBJECT_ID('dbo.coach_branch_transfer')",Integer.class)==null) {
            try {
                db.execute(Files.readString(Path.of("src/main/resources/db/migration/V11__coach_branch_transfer.sql")));
            } catch(java.io.IOException ex) { throw new IllegalStateException(ex); }
        }
        var branches=mock(BranchRepository.class);
        var venue=mock(VenueStore.class);
        var service=new Coaches(db,branches,venue);
        long source=db.queryForObject("SELECT branch_id FROM dbo.coach WHERE coach_id=?",Long.class,coach);
        String original=db.queryForObject("SELECT name FROM dbo.branch WHERE branch_id=?",String.class,source);
        long target=db.queryForObject("INSERT dbo.branch(name,operating_status) OUTPUT inserted.branch_id VALUES ('Test destination','inactive')",Long.class);
        when(branches.existsById(source)).thenReturn(true);
        var admin=new Actor(actor,"admin",null);
        var staff=new Actor(actor,"staff",source);
        assertThrows(ContractException.class,()->service.transfer(staff,source,coach,target));
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,source));
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,target));
        db.update("UPDATE dbo.branch SET operating_status='active' WHERE branch_id=?",target);
        db.update("DELETE FROM dbo.coach_availability WHERE coach_id=?",coach);
        db.update("INSERT dbo.coach_availability(coach_id,weekday,starts_at,ends_at) VALUES (?,1,'08:00','12:00')",coach);
        when(venue.hours(target)).thenReturn(java.util.List.of());
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,target));
        when(venue.hours(target)).thenReturn(java.util.List.of(
                new VenueStore.Hours(1,java.time.LocalTime.of(8,0),java.time.LocalTime.of(12,0))));
        db.update("UPDATE dbo.coach_reservation SET reservation_status='confirmed',starts_at='20980101 01:00',ends_at='20980101 02:30' WHERE coach_reservation_id=?",rid);
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,target));
        db.update("UPDATE dbo.coach_reservation SET reservation_status='held',hold_expires_at='20970101' WHERE coach_reservation_id=?",rid);
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,target));
        db.update("UPDATE dbo.coach_reservation SET reservation_status='completed',hold_expires_at=NULL,starts_at='20180101 01:00',ends_at='20180101 02:30' WHERE coach_reservation_id=?",rid);
        service.transfer(admin,source,coach,target);
        assertThrows(ContractException.class,()->service.transfer(admin,source,coach,target));
        assertEquals(target,db.queryForObject("SELECT branch_id FROM dbo.coach WHERE coach_id=?",Long.class,coach));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM dbo.coach_branch_transfer WHERE coach_id=? AND to_branch_id=?",Integer.class,coach,target));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM dbo.coach_availability WHERE coach_id=?",Integer.class,coach));
        var portal=new CoachPortal(db);
        assertEquals(1,portal.stats(coach,month.atDay(1),month.atEndOfMonth(),"month").size());
        var statement=(java.util.Map<?,?>)new CoachPayroll(db).statement(coach,month.atDay(1),month.atEndOfMonth());
        var row=(java.util.Map<?,?>)((java.util.List<?>)statement.get("sessions")).getFirst();
        assertEquals(original,row.get("branchName"));
    }
}
