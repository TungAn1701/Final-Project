package com.smartinsole.customer.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "gait_sessions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GaitSessionEntity {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private CustomerEntity customer;

    @Column(length = 30)
    private String deviceMac;

    @Column(length = 50)
    private String activityType;

    private int stepCount;

    @Column(length = 30)
    private String status; // "RECORDING", "COMPLETED", "PAUSED"

    @Column(columnDefinition = "TEXT")
    private String notes;

    private LocalDateTime startTime;

    private LocalDateTime endTime;

    @Column(name = "data_source", length = 16)
    private String dataSource; // "SIMULATED" (web scan button), "DEVICE" (real sensor), null when unknown

    // Subject-level Aggregated Strategy 1-3-1-1 ML Diagnosis & 7 CAD Specifications
    @Column(name = "sensor_layout", length = 48)
    private String sensorLayout;

    @Column(name = "analysis_status", length = 24)
    private String analysisStatus; // ANALYZED | PENDING | PROCESSING | NO_VALID_STEPS | SKIPPED_LEFT | FAILED

    @Column(name = "valid_step_count")
    private Integer validStepCount;

    @Column(name = "arch_class")
    private Integer archClass;

    @Column(name = "arch_label", length = 80)
    private String archLabel;

    @Column(name = "arch_index_predicted")
    private Double archIndexPredicted;

    @Column(name = "prob_high_arch")
    private Double probHighArch;

    @Column(name = "prob_normal_arch")
    private Double probNormalArch;

    @Column(name = "prob_flat_foot")
    private Double probFlatFoot;

    @Column(name = "flat_foot_binary_prob")
    private Double flatFootBinaryProb;

    @Column(name = "flat_foot_screening")
    private Boolean flatFootScreening;

    @Column(name = "cad_arch_height_mm")
    private Double cadArchHeightMm;

    @Column(name = "cad_heel_wedge_deg")
    private Double cadHeelWedgeDeg;

    @Column(name = "cad_heel_cup_depth_mm")
    private Double cadHeelCupDepthMm;

    @Column(name = "cad_meta_dome_mm")
    private Double cadMetaDomeMm;

    @Column(name = "cad_shore_arch_a")
    private Double cadShoreArchA;

    @Column(name = "cad_shore_heel_a")
    private Double cadShoreHeelA;

    @Column(name = "cad_shore_fore_a")
    private Double cadShoreForeA;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "session", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<FootstepMeasurementEntity> footsteps = new ArrayList<>();
}
