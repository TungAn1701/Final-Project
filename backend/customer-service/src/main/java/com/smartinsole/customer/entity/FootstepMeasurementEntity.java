package com.smartinsole.customer.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "footstep_measurements")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FootstepMeasurementEntity {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private GaitSessionEntity session;

    @Column(nullable = false)
    private int stepNumber;

    @Column(length = 10, nullable = false)
    private String footSide; // "left" or "right"

    @Column(nullable = false)
    private double durationMs;

    @Column(nullable = false)
    private int sampleCount;

    private double peakPressureP0;
    private double peakPressureP1;
    private double peakPressureP2;
    private double peakPressureP3;
    private double peakPressureP4;
    private double peakPressureP5;

    private double avgTotalPressure;

    // Strategy 1-3-1-1 3-Stage ML Analysis Columns (nullable for backward compatibility)
    @Column(name = "analysis_status", length = 24)
    private String analysisStatus; // ANALYZED | INVALID_STEP | SKIPPED_LEFT | FAILED | PENDING

    @Column(name = "valid_step")
    private Boolean validStep;

    @Column(name = "valid_confidence")
    private Double validConfidence;

    @Column(name = "arch_class")
    private Integer archClass; // 0 = High Arch, 1 = Normal Arch, 2 = Flat Foot

    @Column(name = "arch_label", length = 80)
    private String archLabel;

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

    @Column(name = "arch_index_predicted")
    private Double archIndexPredicted;

    // Research-only step-level metrics (Dataset 3 FSR — hidden from primary UI)
    @Column(name = "clinical_valgus_prob")
    private Double clinicalValgusProb;

    @Column(name = "tca_angle_deg_est")
    private Double tcaAngleDegEst;

    // Stage 3: 7 CAD Insole Design Parameters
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
    private LocalDateTime recordedAt;
}
