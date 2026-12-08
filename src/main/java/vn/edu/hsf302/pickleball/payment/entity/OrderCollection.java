package vn.edu.hsf302.pickleball.payment.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.Instant;
import vn.edu.hsf302.pickleball.payment.entity.enums.*;
@Entity
@Table(name = "order_collection",
        uniqueConstraints = @UniqueConstraint(columnNames = "financial_transaction_id"))
@Getter @Setter @NoArgsConstructor
public class OrderCollection {

    @Id
    @Column(name = "order_id")
    private Long orderId;                     // PK dùng chung với Order, nên không có @GeneratedValue

    @Column(name = "financial_transaction_id", nullable = false)
    private Long financialTransactionId;

    @Column(name = "credited_at", nullable = false)
    private Instant creditedAt;
}
