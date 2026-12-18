package vn.edu.hsf302.pickleball.service.coach;

import java.math.BigDecimal;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hsf302.pickleball.exception.ContractException;

@Service
@Transactional(isolation = Isolation.SERIALIZABLE)
public class CoachPayroll {
    private final JdbcTemplate db;
    public CoachPayroll(JdbcTemplate db) { this.db = db; }

    private void lock(long coach) {
        if (db.queryForList("SELECT coach_id FROM dbo.coach WITH (UPDLOCK,HOLDLOCK) WHERE coach_id=?", coach).isEmpty())
            throw ContractException.notFound();
    }

    private static void check(boolean ok) {
        if (!ok) throw ContractException.stateConflict("Dữ liệu đã thay đổi hoặc chưa đủ điều kiện. Vui lòng tải lại và kiểm tra.");
    }

    @Transactional(readOnly=true)
    public Object roster(YearMonth month) {
        return db.queryForList("""
            SELECT CONVERT(varchar,c.coach_id) id,c.name,b.name branch,c.current_hourly_price price,c.share_pct pct,
            (SELECT COUNT(*) FROM dbo.coach_request q WHERE q.coach_id=c.coach_id AND decision IS NULL) requests,
            COALESCE(SUM(CASE WHEN e.sessionState='completed' THEN actualMinutes ELSE 0 END),0) minutes,
            COALESCE(SUM(CASE WHEN e.done=1 THEN fee ELSE 0 END),0) gross,
            COALESCE(SUM(COALESCE(earned,paid+locked)),0) earned, COALESCE(SUM(paid),0) paid,
            COUNT(CASE WHEN e.earned IS NULL AND (e.sessionState<>'confirmed' OR e.endTime<=DATEADD(hour,7,SYSUTCDATETIME())) THEN 1 END) unresolved
            FROM dbo.coach c JOIN dbo.branch b ON c.branch_id=b.branch_id
            LEFT JOIN dbo.coach_earnings e ON c.coach_id=e.coach_id AND e.startTime>=? AND e.startTime<?
            GROUP BY c.coach_id,c.name,b.name,c.current_hourly_price,c.share_pct ORDER BY requests DESC,c.name
            """,month.atDay(1),month.plusMonths(1).atDay(1));
    }

    @Transactional(readOnly=true)
    public Object statement(long coach, LocalDate from, LocalDate to) {
        if (from.isAfter(to) || to.isAfter(from.plusYears(1)) || from.getYear()<1 || to.getYear()>9998)
            throw ContractException.validation("Chọn khoảng thời gian tối đa một năm.");
        var sessions = db.queryForList("""
            SELECT CONVERT(varchar,rid) id,CONVERT(varchar,e.booking_id) booking,br.name branchName,
            CONVERT(varchar,booked.branch_id) branchId,booked.booking_status bookingStatus,
            (SELECT CONVERT(varchar,MIN(i.order_id)) FROM dbo.order_item i JOIN dbo.orders o ON o.order_id=i.order_id
             WHERE i.coach_reservation_id=e.rid AND i.item_kind='coach_fee' AND o.booking_id=e.booking_id
             AND o.branch_id=booked.branch_id) orderId,
            CONVERT(varchar,DATEADD(hour,7,booked.checked_in_at),126) checkedIn,
            CONVERT(varchar,DATEADD(hour,7,booked.checked_out_at),126) checkedOut,
            CONVERT(varchar,DATEADD(hour,7,h.started),126) handover,
            CASE WHEN sessionState='confirmed' AND endTime<=DATEADD(hour,7,SYSUTCDATETIME()) THEN 1 ELSE 0 END overdue,
            DATEDIFF(minute,startTime,endTime) plannedMinutes,
            CASE WHEN h.started IS NOT NULL AND actualMinutes>0 THEN
                CONVERT(varchar,CASE WHEN DATEADD(hour,7,h.started)>startTime THEN DATEADD(hour,7,h.started) ELSE startTime END,126)
            END actualStart,
            CONVERT(varchar,startTime,126) starts,CONVERT(varchar,endTime,126) ends,
            CASE WHEN sessionState='completed' THEN actualMinutes ELSE DATEDIFF(minute,startTime,endTime) END minutes,
            CONVERT(varchar,actualEnd,126) actualEnd,timeIssue,hourly,fee,pct,sessionState,done,earned,paid,locked,
            CASE WHEN sessionState='confirmed' OR (done=1 AND locked=0 AND paid=0) THEN ROUND(fee*pct/100,0) END forecast,
            CASE WHEN (timeIssue IN ('early','late','missed') OR (sessionState='completed' AND done=0))
              AND actualMinutes>0 AND refunds=0 AND pending=0 AND locked=0 AND paid=0
              THEN ROUND(fee*pct/100*actualMinutes/NULLIF(DATEDIFF(minute,startTime,endTime),0),0) END suggested,
            collected,refunds,pending,reason,disputed,
            (SELECT STRING_AGG(CONVERT(nvarchar(max),c.court_code),N', ') FROM dbo.court_allocation a
             JOIN dbo.court c ON c.court_id=a.court_id JOIN dbo.booking b ON b.booking_id=a.booking_id
             WHERE a.booking_id=e.booking_id AND a.starts_at<DATEADD(hour,-7,e.endTime)
             AND a.ends_at>DATEADD(hour,-7,e.startTime)
             AND (a.allocation_status IN ('allocated','in_use') OR a.released_at=b.checked_out_at)) courts
            FROM dbo.coach_earnings e JOIN dbo.booking booked ON booked.booking_id=e.booking_id
            JOIN dbo.branch br ON br.branch_id=booked.branch_id
            OUTER APPLY (SELECT MIN(happened_at) started FROM dbo.booking_history
                         WHERE booking_id=e.booking_id AND event_kind='court_use_started') h
            WHERE e.coach_id=? AND startTime>=? AND startTime<? ORDER BY startTime DESC
            """,coach,from,to.plusDays(1));
        var requests = db.queryForList("""
            SELECT CONVERT(varchar,id) id,CONVERT(varchar,reservation_id) reservation,price,reason,
            CONVERT(varchar,DATEADD(hour,7,created_at),126) created,decision,reply
            FROM dbo.coach_request WHERE coach_id=? ORDER BY created_at DESC
            """,coach);
        var batches = db.queryForList("""
            SELECT CONVERT(varchar,b.id) id,period,amount,method,reference,note,
            CONVERT(char(10),days.workDay,23) workDay,
            CONVERT(varchar,DATEADD(hour,7,paid_at),126) paid,
            CONVERT(varchar,DATEADD(hour,7,closed_at),126) closed,
            CONVERT(varchar,DATEADD(hour,7,voided_at),126) voided,
            CASE WHEN EXISTS (SELECT 1 FROM dbo.coach_batch_line l LEFT JOIN dbo.coach_earnings e ON e.rid=l.reservation_id
                WHERE l.batch_id=b.id AND (e.earned IS NULL OR e.earned-e.paid<>l.amount OR e.locked<>l.amount))
                THEN 1 ELSE 0 END blocked,
            (SELECT STRING_AGG(CONVERT(varchar(max),reservation_id),',') FROM dbo.coach_batch_line WHERE batch_id=b.id) items
            FROM dbo.coach_batch b
            OUTER APPLY (
              SELECT CASE WHEN MIN(CONVERT(date,DATEADD(hour,7,r.starts_at)))=MAX(CONVERT(date,DATEADD(hour,7,r.starts_at)))
                     THEN MIN(CONVERT(date,DATEADD(hour,7,r.starts_at))) END workDay
              FROM dbo.coach_batch_line l JOIN dbo.coach_reservation r ON r.coach_reservation_id=l.reservation_id
              WHERE l.batch_id=b.id
            ) days
            WHERE b.coach_id=? AND period BETWEEN ? AND ? AND (days.workDay IS NULL OR days.workDay BETWEEN ? AND ?)
            ORDER BY b.id DESC
            """,coach,YearMonth.from(from).toString(),YearMonth.from(to).toString(),from,to);
        return Map.of("sessions",sessions,"requests",requests,"batches",batches,
            "rate",db.queryForMap("SELECT current_hourly_price price,share_pct pct FROM dbo.coach WHERE coach_id=?",coach));
    }

    public void request(long coach, Long reservation, BigDecimal price, String reason) {
        lock(coach);
        if ((price==null)==(reservation==null)) throw ContractException.validation("Chọn một loại yêu cầu.");
        if (reservation!=null) check(!db.queryForList("""
            SELECT rid FROM dbo.coach_earnings WHERE coach_id=? AND rid=? AND (sessionState<>'confirmed' OR endTime<=DATEADD(hour,7,SYSUTCDATETIME()))
            """,coach,reservation).isEmpty());
        check(db.queryForList("SELECT id FROM dbo.coach_request WHERE coach_id=? AND ISNULL(reservation_id,0)=? AND decision IS NULL",
                coach,reservation==null?0:reservation).isEmpty());
        db.update("INSERT dbo.coach_request(coach_id,reservation_id,price,reason) VALUES (?,?,?,?)",coach,reservation,price,reason.strip());
    }

    public void decide(long coach,long actor,long id,String decision,String reply) {
        lock(coach);
        check(db.update("""
            UPDATE dbo.coach_request SET decision=?,reply=?,decided_by=?,decided_at=SYSUTCDATETIME()
            WHERE id=? AND coach_id=? AND decision IS NULL AND
            ((price IS NOT NULL AND ? IN ('approved','rejected')) OR (reservation_id IS NOT NULL AND ?='resolved'))
            """,decision,reply.strip(),actor,id,coach,decision,decision)==1);
        if ("approved".equals(decision))
            db.update("UPDATE dbo.coach SET current_hourly_price=(SELECT price FROM dbo.coach_request WHERE id=?) WHERE coach_id=?",id,coach);
    }

    public void review(long coach,long actor,long rid,BigDecimal amount,String reason) {
        lock(coach);
        check(db.update("""
            INSERT dbo.coach_review(reservation_id,amount,reason,refund_count,reviewed_by)
            SELECT rid,?,?,refunds,? FROM dbo.coach_earnings WHERE coach_id=? AND rid=? AND pending=0 AND locked=0
            AND (sessionState='no_show' OR (done=1 AND collected=1))
            AND ?<=ROUND(fee,0) AND (earned IS NULL OR earned<>? OR disputed=1)
            """,amount,reason.strip(),actor,coach,rid,amount,amount)==1);
    }

    public record Adjustment(@Positive long reservation, @NotNull @PositiveOrZero @Digits(integer=16,fraction=0) BigDecimal amount,
                             @NotBlank @Size(max=500) String reason, BigDecimal previous) {}

    // startTime in coach_earnings is already in Vietnam time. The month is only an index for reports.
    public void reviewDay(long coach,long actor,LocalDate start,List<Adjustment> reviews) {
        if (start.getYear()<1 || start.getYear()>9998) throw ContractException.validation("Ngày dạy không hợp lệ.");
        lock(coach);
        var end=start.plusDays(1);
        var adjusted=new HashSet<Long>();
        for (var change:reviews) {
            check(adjusted.add(change.reservation()));
            check(!db.queryForList("""
                    SELECT rid FROM dbo.coach_earnings WHERE coach_id=? AND rid=? AND startTime>=? AND startTime<?
                    AND disputed=0 AND ((earned IS NULL AND CAST(? AS decimal(19,0)) IS NULL) OR earned=?)
                    """,coach,change.reservation(),start,end,change.previous(),change.previous()).isEmpty());
            review(coach,actor,change.reservation(),change.amount(),change.reason());
        }
    }

    public void close(long coach,long actor,LocalDate start,BigDecimal expected,
                      Map<Long,BigDecimal> preview,List<Adjustment> reviews) {
        reviewDay(coach,actor,start,reviews);
        var end=start.plusDays(1);
        var lines=db.queryForList("""
            SELECT rid,earned-paid due FROM dbo.coach_earnings WHERE coach_id=? AND startTime>=? AND startTime<?
            AND earned IS NOT NULL AND locked=0 AND earned<>paid AND disputed=0 AND pending=0
            AND fee IS NOT NULL AND (sessionState='no_show' OR (done=1 AND collected=1))
            """,coach,start,end);
        var total=lines.stream().map(l->(BigDecimal) l.get("due")).reduce(BigDecimal.ZERO,BigDecimal::add);
        check(!lines.isEmpty() && lines.size()==preview.size() && total.signum()>=0 && total.compareTo(expected)==0);
        for (var line:lines) {
            var amount=preview.get(((Number)line.get("rid")).longValue());
            check(amount!=null && amount.compareTo((BigDecimal)line.get("due"))==0);
        }
        Long batch=db.queryForObject("""
            INSERT dbo.coach_batch(coach_id,period,amount,closed_by) OUTPUT inserted.id VALUES (?,?,?,?)
            """,Long.class,coach,YearMonth.from(start).toString(),total,actor);
        for (var line:lines) db.update("INSERT dbo.coach_batch_line(batch_id,reservation_id,amount) VALUES (?,?,?)",
                batch,line.get("rid"),line.get("due"));
    }

    public void settle(long coach,long actor,long batch,String method,String reference,String note) {
        lock(coach);
        if ("void".equals(method)) {
            if (note==null || note.isBlank()) throw ContractException.validation("Nhập lý do hủy bảng.");
            check(db.update("""
                UPDATE dbo.coach_batch SET voided_at=SYSUTCDATETIME(),voided_by=?,note=?
                WHERE id=? AND coach_id=? AND paid_at IS NULL AND voided_at IS NULL
                """,actor,note,batch,coach)==1);
            return;
        }
        if (reference==null || reference.isBlank()) throw ContractException.validation("Nhập mã giao dịch hoặc số phiếu chi.");
        check(db.queryForList("SELECT id FROM dbo.coach_batch WHERE reference=?",reference.strip()).isEmpty());
        check(db.update("""
            UPDATE dbo.coach_batch SET paid_at=SYSUTCDATETIME(),paid_by=?,method=?,reference=?,note=?
            WHERE id=? AND coach_id=? AND paid_at IS NULL AND voided_at IS NULL AND NOT EXISTS (
              SELECT 1 FROM dbo.coach_batch_line t LEFT JOIN dbo.coach_earnings e ON e.rid=t.reservation_id
              WHERE t.batch_id=? AND (e.earned IS NULL OR e.earned-e.paid<>t.amount OR e.locked<>t.amount))
            """,actor,method,reference.strip(),note,batch,coach,batch)==1);
    }
}
