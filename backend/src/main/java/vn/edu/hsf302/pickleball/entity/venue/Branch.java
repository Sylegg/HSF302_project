package vn.edu.hsf302.pickleball.entity.venue;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(schema = "dbo", name = "branch")
public class Branch {
    @Id
    @Column(name = "branch_id")
    private Long id;

    @Nationalized
    @Column(name = "name", nullable = false, length = 160)
    private String name;

    @Column(name = "operating_status", nullable = false, length = 32)
    private String status;

    protected Branch() {}

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getStatus() { return status; }
}
