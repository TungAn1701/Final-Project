package com.smartinsole.payment.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "scan_credit_ledger")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScanCreditLedgerEntity {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "customer_id", nullable = false, length = 36)
    private String customerId;

    @Column(nullable = false)
    private int delta; // positive (+1, +3, +5) or negative (-1)

    @Column(nullable = false, length = 30)
    private String reason; // ORDER_BONUS | CREDIT_TOPUP | SCAN_CONSUMED

    @Column(name = "reference_id", length = 64)
    private String referenceId; // orderCode or sessionId

    @Column(name = "sensor_code", length = 40)
    private String sensorCode;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
