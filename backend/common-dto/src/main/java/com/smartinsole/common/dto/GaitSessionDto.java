package com.smartinsole.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * Gait recording session associated with a customer, including Subject-level aggregated ML diagnosis.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GaitSessionDto implements Serializable {

    private String id;
    private String customerId;
    private String deviceMac;
    private String activityType; // "walking", "running", "standing"
    private int stepCount;
    private String status;       // "RECORDING", "COMPLETED", "PAUSED"
    private String notes;
    private String dataSource;   // "SIMULATED" (web scan button), "DEVICE" (real sensor), null when unknown
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private LocalDateTime createdAt;

    // Subject-level Aggregated Strategy 1-3-1-1 ML Diagnosis & 7 CAD Parameters
    private String sensorLayout;
    private String analysisStatus; // ANALYZED | PENDING | PROCESSING | NO_VALID_STEPS | SKIPPED_LEFT | FAILED
    private Integer validStepCount;
    private Integer archClass; // 0 = High Arch, 1 = Normal Arch, 2 = Flat Foot
    private String archLabel;
    private Double archIndexPredicted;
    private Double probHighArch;
    private Double probNormalArch;
    private Double probFlatFoot;
    private Double flatFootBinaryProb;
    private Boolean flatFootScreening;
    private CadInsoleSpecDto cadInsoleSpec;
}
