package com.smartinsole.common.constants;

/**
 * Strategy 1-3-1-1 Inverted Triangle (Apex P3 near P5) — Right Foot EU 41-43 Sensor Layout
 * and Hardware Protocol Constants (14 cm width pad, heel back edge Y = 0).
 */
public final class SensorConstants {

    private SensorConstants() {}

    public static final String SENSOR_LAYOUT_NAME = "1-3-1-1-TRIANGLE-RIGHT-41-43";

    // BLE 20-byte Custom GATT Packet Protocol [0xAA 0x55, uint32 ts, 6x uint16 p0..p5, uint8 battery, uint8 checksum]
    public static final byte[] BLE_PACKET_HEADER = new byte[]{(byte) 0xAA, (byte) 0x55};
    public static final int BLE_PACKET_SIZE = 20;
    public static final double DEFAULT_SAMPLING_RATE_HZ = 50.0;

    // Sliding Window Gait Detection Thresholds (kPa)
    public static final double STEP_START_PRESSURE_THRESHOLD_KPA = 10.0; // Sum > 10 kPa starts footstep
    public static final double STEP_END_PRESSURE_THRESHOLD_KPA = 5.0;    // Sum < 5 kPa ends footstep
    public static final int MIN_STANCE_SAMPLES = 12; // ~240ms at 50Hz
    public static final int MAX_STANCE_SAMPLES = 120; // ~2400ms at 50Hz

    // Strategy 1-3-1-1 Inverted Triangle normalized 2D coordinates (X: Medial->Lateral 0..1, Y: Heel->Toe 0..1)
    // p0: Heel (RP-S40-ST 40x40mm)
    // p1: MT1 / 1st Metatarsal (RP-S40-ST 40x40mm)
    // p2: Anterior Medial Arch (RP-C18.4-ST Ø18.4mm)
    // p3: Apex Medial Arch near P5 (RP-C18.4-ST Ø18.4mm)
    // p4: Posterior Medial Arch (RP-C18.4-ST Ø18.4mm)
    // p5: Lateral Arch / Cuboid (RP-C18.4-ST Ø18.4mm)
    public static final double[] SENSOR_COORDINATES_X = {0.45, 0.35, 0.37, 0.54, 0.37, 0.79};
    public static final double[] SENSOR_COORDINATES_Y = {0.13, 0.74, 0.57, 0.43, 0.30, 0.43};

    // Anatomical coordinates (mm) relative to Right-Foot Heel Back-Edge Center (X < 0 Medial, X > 0 Lateral)
    public static final double[] SENSOR_ANAT_X_MM = {0.0, -10.0, -8.0, 8.0, -8.0, 32.0};
    public static final double[] SENSOR_ANAT_Y_MM = {35.0, 195.0, 150.0, 115.0, 80.0, 115.0};

    // Flat-foot binary screening threshold calibrated on StepUP-P150 Right Foot
    public static final double FLAT_FOOT_BINARY_THRESHOLD = 0.7561;
}
