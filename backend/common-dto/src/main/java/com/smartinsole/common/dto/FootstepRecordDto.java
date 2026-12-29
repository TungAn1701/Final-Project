package com.smartinsole.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * Footstep measurement summary record saved during customer sessions,
 * enriched with Strategy 1-3-1-1 ML diagnosis and 7 CAD insole specifications.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FootstepRecordDto implements Serializable {

    private String id;
    private String sessionId;
    private int stepNumber;
    private String footSide; // "left" or "right"
    private double durationMs;
    private int sampleCount;
    private double peakPressureP0; // Heel (RP-S40-ST)
    private double peakPressureP1; // MT1 / Big Toe Joint (RP-S40-ST)
    private double peakPressureP2; // Anterior Medial Arch (RP-C18.4-ST)
    private double peakPressureP3; // Apex Medial Arch near P5 (RP-C18.4-ST)
    private double peakPressureP4; // Posterior Medial Arch (RP-C18.4-ST)
    private double peakPressureP5; // Lateral Arch / Cuboid (RP-C18.4-ST)
    private double avgTotalPressure;
    private LocalDateTime recordedAt;

    // Strategy 1-3-1-1 3-Stage ML Analysis Fields (nullable for legacy/left/fallback records)
    private String analysisStatus; // ANALYZED | INVALID_STEP | SKIPPED_LEFT | FAILED | PENDING
    private Boolean validStep;
    private Double validConfidence;
    private Integer archClass; // 0 = High Arch, 1 = Normal Arch, 2 = Flat Foot
    private String archLabel;
    private Double probHighArch;
    private Double probNormalArch;
    private Double probFlatFoot;
    private Double flatFootBinaryProb;
    private Boolean flatFootScreening;
    private Double archIndexPredicted;
    private Double clinicalValgusProb; // Research-only (Dataset 3 FSR)
    private Double tcaAngleDegEst;     // Research-only (Dataset 3 FSR)
    private CadInsoleSpecDto cadInsoleSpec;
}
