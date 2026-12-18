package vn.edu.hsf302.pickleball.entity.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Nationalized;

/** Partial mapping for booking queries and conditional updates. Creation belongs to the schedule module. */
@Entity
@Table(schema = "dbo", name = "court_type")
public class BookingCourtType {
    @Id
    @Column(name = "court_type_id")
    private Long id;

    @Nationalized
    @Column(name = "name", length = 160)
    private String name;

    protected BookingCourtType() {}
}
