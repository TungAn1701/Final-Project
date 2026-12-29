package com.smartinsole.customer.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.Map;

/**
 * Raw 6-channel signal of one footstep, kept apart from footstep_measurements so listing steps stays light.
 * samples holds one array per channel: {"t":[ms from step start], "p0":[kPa], ..., "p5":[kPa]}.
 */
@Entity
@Table(name = "footstep_samples")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FootstepSamplesEntity {

    @Id
    @Column(name = "footstep_id", length = 36)
    private String footstepId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId
    @JoinColumn(name = "footstep_id")
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private FootstepMeasurementEntity footstep;

    @Column(name = "sampling_rate_hz", nullable = false)
    private double samplingRateHz;

    /** Sensor clock (ms) of the first sample. */
    @Column(name = "start_timestamp_ms", nullable = false)
    private double startTimestampMs;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "samples", nullable = false)
    private Map<String, List<Double>> samples;
}
