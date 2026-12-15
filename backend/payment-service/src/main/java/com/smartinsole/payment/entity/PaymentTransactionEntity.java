package com.smartinsole.payment.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transactions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentTransactionEntity {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "order_id", nullable = false, length = 36)
    private String orderId;

    @Column(name = "order_code", nullable = false, length = 40)
    private String orderCode;

    @Column(name = "request_id", nullable = false, unique = true, length = 64)
    private String requestId;

    @Column(nullable = false, length = 20)
    private String gateway; // MOMO | STRIPE

    @Column(name = "amount_vnd", nullable = false)
    private long amountVnd;

    @Column(name = "gateway_trans_id", length = 80)
    private String gatewayTransId;

    @Column(name = "pay_url", length = 512)
    private String payUrl;

    @Column(name = "qr_code_url", length = 512)
    private String qrCodeUrl;

    @Column(length = 128)
    private String signature;

    @Column(name = "result_code")
    private Integer resultCode;

    @Column(nullable = false, length = 20)
    private String status; // INITIATED | SUCCESS | FAILED

    @Column(name = "raw_message", length = 255)
    private String rawMessage;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
