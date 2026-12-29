package com.smartinsole.common.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Single time-point 6-channel FSR sensor measurement in kPa.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class FSRSampleDto implements Serializable {

    private double timestampMs;
    private double p0; // Heel
    private double p1; // MT1 / 1st metatarsal
    private double p2; // Anterior medial arch
    private double p3; // Apex medial arch (near P5)
    private double p4; // Posterior medial arch
    private double p5; // Lateral arch / cuboid

    @JsonIgnore
    public double getTotalPressure() {
        return p0 + p1 + p2 + p3 + p4 + p5;
    }

    @JsonIgnore
    public double[] getPressuresAsArray() {
        return new double[]{p0, p1, p2, p3, p4, p5};
    }
}
