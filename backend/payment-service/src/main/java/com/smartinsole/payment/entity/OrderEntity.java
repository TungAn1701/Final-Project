package com.smartinsole.payment.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "orders")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderEntity {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "order_code", nullable = false, unique = true, length = 40)
    private String orderCode;

    @Column(name = "customer_id", nullable = false, length = 36)
    private String customerId;

    @Column(name = "order_type", nullable = false, length = 20)
    private String orderType; // DEVICE | CREDITS

    @Column(name = "device_size", length = 10)
    private String deviceSize; // S | M | L (nullable for CREDITS)

    @Column(nullable = false)
    private int quantity;

    @Column(name = "bonus_credits", nullable = false)
    private int bonusCredits;

    @Column(name = "amount_vnd", nullable = false)
    private long amountVnd;

    @Column(nullable = false, length = 20)
    private String gateway; // MOMO | STRIPE

    @Column(nullable = false, length = 20)
    private String status; // PENDING | PAID | FAILED

    @Column(name = "recipient_name", length = 120)
    private String recipientName;

    @Column(name = "phone_number", length = 30)
    private String phoneNumber;

    @Column(name = "shipping_address", length = 255)
    private String shippingAddress;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
