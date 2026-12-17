package vn.edu.hsf302.pickleball.service.coach;

import java.io.*;
import java.time.*;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.dto.VenueSlot;

@Service
public class CoachPortal {
    private final JdbcTemplate db;
    public CoachPortal(JdbcTemplate db) { this.db = db; }
    private static final String SOURCE = """
         FROM dbo.coach_reservation r JOIN dbo.booking b ON b.booking_id=r.booking_id
         -- Chi nhánh của buổi dạy được xác định theo đơn đặt sân.
         JOIN dbo.branch br ON br.branch_id=b.branch_id
         OUTER APPLY (SELECT CASE WHEN MIN(ord.currency)=MAX(ord.currency) THEN MIN(ord.currency) END currency
                      FROM dbo.order_item item JOIN dbo.orders ord ON ord.order_id=item.order_id
                      WHERE item.coach_reservation_id=r.coach_reservation_id AND item.item_kind='coach_fee'
                        AND ord.booking_id=b.booking_id AND ord.branch_id=b.branch_id) o
         WHERE r.coach_id=?
         """;
    private static final String PERIOD = " AND r.starts_at>=? AND r.starts_at<? ";
    private static final String ACTIVE=" AND r.reservation_status='confirmed' AND b.booking_status IN ('confirmed','checked_in') AND r.ends_at>SYSUTCDATETIME() ";
    private static final String DONE=" AND r.reservation_status='completed' AND b.booking_status IN ('checked_in','completed') ";
    private static final String HISTORY=" AND ((r.reservation_status='confirmed' AND r.ends_at<=SYSUTCDATETIME()) OR r.reservation_status='cancelled' OR r.reservation_status='completed') ";
    private static final String FIELDS="""
        SELECT CONVERT(varchar,r.coach_reservation_id) reservationId,CONVERT(varchar,b.booking_id) bookingId,
            br.name branchName,CONVERT(varchar(23),r.starts_at,126)+'Z' startsAt,CONVERT(varchar(23),r.ends_at,126)+'Z' endsAt,
            CASE WHEN b.booking_status='no_show' THEN 'no_show' ELSE r.reservation_status END status,
            CONVERT(varchar(40),r.hourly_price_snapshot) hourlyPrice,CONVERT(varchar(40),r.confirmed_fee) confirmedFee,o.currency,
            (SELECT STRING_AGG(CONVERT(nvarchar(max),ct.court_code),N', ') WITHIN GROUP (ORDER BY ct.court_code)
             FROM dbo.court_allocation a JOIN dbo.court ct ON ct.court_id=a.court_id AND ct.branch_id=b.branch_id
             WHERE a.booking_id=b.booking_id AND a.starts_at<r.ends_at AND a.ends_at>r.starts_at
              AND (a.allocation_status IN ('allocated','in_use') OR (a.allocation_status='released' AND a.released_at=b.checked_out_at))
             HAVING COUNT(*)=b.requested_court_count) courts
        """;
    private LocalDateTime utc(LocalDate day) {
        return day.atStartOfDay(VenueSlot.ZONE).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
    }
    private void range(LocalDate from,LocalDate to) {
        if(from.isAfter(to)||from.plusYears(1).isBefore(to)||from.getYear()<1||to.getYear()>9998)
            throw ContractException.validation("Khoảng ngày không hợp lệ.");
    }
    /** Lịch gần đây chỉ thuộc hồ sơ đang đăng nhập, không trả thông tin khách. */
    public List<Map<String,Object>> updates(long coach) {
        return db.queryForList("""
                SELECT TOP 8 CONVERT(varchar,h.booking_history_id) id,CONVERT(varchar,b.booking_id) booking,
                  h.event_kind kind,CONVERT(varchar,DATEADD(hour,7,h.happened_at),126) happened,
                  CONVERT(varchar,DATEADD(hour,7,r.starts_at),126) starts,
                  CONVERT(varchar,DATEADD(hour,7,r.ends_at),126) ends
                FROM dbo.coach_reservation r JOIN dbo.booking b ON b.booking_id=r.booking_id
                CROSS APPLY (SELECT TOP 1 booking_history_id,event_kind,happened_at FROM dbo.booking_history
                  WHERE booking_id=b.booking_id AND (event_kind IN
                    ('confirmed','coach_added','coach_changed','rescheduled','cancelled','no_show','coach_ended','checked_out')
                    OR (event_kind='created' AND b.collection_mode='at_venue'))
                  ORDER BY happened_at DESC,booking_history_id DESC) h
                WHERE r.coach_id=? AND r.reservation_status IN ('confirmed','completed','cancelled')
                ORDER BY h.happened_at DESC,h.booking_history_id DESC
                """,coach);
    }

    public Object next(long coach) {
        return db.queryForList(FIELDS+SOURCE+ACTIVE+" AND r.starts_at>=SYSUTCDATETIME() ORDER BY r.starts_at,r.coach_reservation_id OFFSET 0 ROWS FETCH NEXT 1 ROW ONLY",coach);
    }
    public Object sessions(long coach,String view,LocalDate from,LocalDate to,int page,int size) {
        range(from,to);
        if(page<0||size<1||size>100) throw ContractException.validation("Phân trang không hợp lệ.");
        boolean history="history".equals(view);
        if(!history && !"schedule".equals(view)) throw ContractException.validation("Loại lịch không hợp lệ.");
        String source=SOURCE+PERIOD+(history?HISTORY:ACTIVE);
        var start=utc(from); var end=utc(to.plusDays(1));
        var rows=db.queryForList(FIELDS+source+" ORDER BY r.starts_at "+(history?"DESC":"ASC")+
                ",r.coach_reservation_id OFFSET ? ROWS FETCH NEXT ? ROWS ONLY",coach,start,end,(long)page*size,size);
        return Map.of("items",rows,"page",page,"size",size,"totalItems",
                db.queryForObject("SELECT COUNT_BIG(*) "+source,Long.class,coach,start,end));
    }
    public List<Map<String,Object>> stats(long coach,LocalDate from,LocalDate to,String granularity) {
        range(from,to);
        int length=switch(granularity){case "day" -> 10;case "month" -> 7;default -> throw ContractException.validation("Kỳ không hợp lệ.");};
        return db.queryForList("""
                SELECT period,currency,COUNT_BIG(*) sessions,SUM(minutes) minutes,
                    CONVERT(varchar(40),SUM(CASE WHEN currency IS NOT NULL THEN COALESCE(fee,0) ELSE 0 END)) knownFeeTotal,
                    SUM(CASE WHEN fee IS NULL OR currency IS NULL THEN 1 ELSE 0 END) missingFeeCount
                FROM (SELECT LEFT(CONVERT(char(10),DATEADD(hour,7,r.starts_at),23),?) period,
                    o.currency,CASE WHEN b.booking_status='completed' THEN r.confirmed_fee ELSE 0 END fee,
                    (SELECT actualMinutes FROM dbo.coach_earnings e WHERE e.rid=r.coach_reservation_id) minutes
                """+SOURCE+PERIOD+DONE+") x GROUP BY period,currency ORDER BY period,currency",length,coach,utc(from),utc(to.plusDays(1)));
    }

    public Map<String,Object> profile(long accountId) {
        return db.queryForMap("""
                SELECT a.display_name displayName,c.name coachName,b.name branchName,c.bio,c.specialization,
                    c.experience_years experienceYears,CONVERT(varchar,c.coach_id) coachId,
                    c.current_hourly_price hourlyPrice,a.phone_normalized phone,a.email_normalized email,
                    (SELECT TOP 1 CONCAT(period,' · ',CONVERT(varchar,amount)) FROM dbo.coach_batch
                     WHERE coach_id=c.coach_id AND paid_at IS NOT NULL ORDER BY paid_at DESC) lastPayout,
                    (SELECT TOP 1 CONCAT(CASE decision WHEN 'approved' THEN N'Đã duyệt giá mới'
                       WHEN 'rejected' THEN N'Từ chối đề xuất giá' ELSE N'Đã kiểm tra thù lao' END,N' · ',reply)
                     FROM dbo.coach_request WHERE coach_id=c.coach_id AND decision IS NOT NULL ORDER BY decided_at DESC) lastReply
                FROM dbo.account a JOIN dbo.coach c ON c.coach_id=a.coach_id JOIN dbo.branch b ON b.branch_id=c.branch_id
                WHERE a.account_id=? AND a.role='coach' AND a.account_status='active' AND c.coach_status='active'
                """,accountId);
    }

    @org.springframework.transaction.annotation.Transactional
    public Map<String,Object> updateProfile(long accountId, long coachId, String displayName,
            String bio, String specialization, Integer experienceYears) {
        if(displayName.strip().length()<2) throw ContractException.validation("Tên quá ngắn.");
        db.update("UPDATE dbo.account SET display_name=? WHERE account_id=?",displayName.strip(),accountId);
        db.update("UPDATE dbo.coach SET bio=?,specialization=?,experience_years=? WHERE coach_id=?",
                bio,specialization,experienceYears,coachId);
        return profile(accountId);
    }

    public Optional<byte[]> avatarBytes(long id) {
        return db.queryForList("SELECT avatar_png FROM dbo.coach WHERE coach_id=? AND avatar_png IS NOT NULL",
                byte[].class,id).stream().findFirst();
    }

    public void avatar(long id, MultipartFile file) {
        if(file.isEmpty() || file.getSize()>1024*1024) throw ContractException.validation("Ảnh tối đa 1 MB.");
        try(var input=new MemoryCacheImageInputStream(file.getInputStream());var output=new ByteArrayOutputStream()) {
            var readers=ImageIO.getImageReaders(input);
            if(!readers.hasNext()) throw ContractException.validation("Chọn ảnh PNG hoặc JPEG.");
            var reader=readers.next();
            try {
                String format=reader.getFormatName().toLowerCase(Locale.ROOT);
                if(!Set.of("png","jpeg").contains(format) || !("image/"+format).equalsIgnoreCase(file.getContentType()))
                    throw ContractException.validation("Định dạng ảnh không hợp lệ.");
                reader.setInput(input,true,true);
                if(reader.getWidth(0)>1600 || reader.getHeight(0)>1600) throw ContractException.validation("Ảnh tối đa 1600 × 1600 pixel.");
                ImageIO.write(reader.read(0),"png",output);
            } finally {reader.dispose();}
            if(db.update("UPDATE dbo.coach SET avatar_png=? WHERE coach_id=?",output.toByteArray(),id)!=1)
                throw ContractException.notFound();
        } catch(IOException ex) {throw ContractException.validation("Không đọc được ảnh.");}
    }
}
