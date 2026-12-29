package com.smartinsole.payment.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** A device that really left the factory. Only serials listed here can be activated by hand. */
@Entity
@Table(name = "manufactured_devices")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ManufacturedDeviceEntity {

    @Id
    @Column(name = "sensor_code", length = 40)
    private String sensorCode;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
