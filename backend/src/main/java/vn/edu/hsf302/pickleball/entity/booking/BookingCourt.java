package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Nationalized;

/** Partial mapping for booking queries and conditional updates. Creation belongs to the schedule module. */
@Entity
@Table(schema = "dbo", name = "court")
public class BookingCourt {
    @Id
    @Column(name = "court_id")
    private Long id;

    @Column(name = "branch_id")
    private Long branchId;

    @Nationalized
    @Column(name = "court_code", length = 64)
    private String code;

    @Column(name = "court_status", length = 32)
    private String status;

    protected BookingCourt() {}
}
