package com.smartinsole.payment.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "customer_devices")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CustomerDeviceEntity {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "customer_id", nullable = false, length = 36)
    private String customerId;

    @Column(name = "sensor_code", nullable = false, unique = true, length = 40)
    private String sensorCode; // e.g. SN-INS-2026-8801

    @Column(name = "short_code", nullable = false, length = 10)
    private String shortCode; // e.g. 8801

    @Column(name = "device_label", length = 120)
    private String deviceLabel;

    @Column(name = "device_size", length = 10)
    private String deviceSize; // S | M | L

    @Column(name = "shoe_size_eu")
    private Double shoeSizeEu;

    @Column(name = "order_code", length = 40)
    private String orderCode;

    @Column(nullable = false, length = 20)
    private String status; // ACTIVE | INACTIVE

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
