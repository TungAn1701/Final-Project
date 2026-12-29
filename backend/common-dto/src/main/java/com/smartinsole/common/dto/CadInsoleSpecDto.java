package com.smartinsole.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * 7 Orthotic Insole CAD/3D-Printing Parameters predicted by Stage 3 ML Designer.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CadInsoleSpecDto implements Serializable {

    private Double archHeightMm;       // H_arch_mm (8 - 24 mm)
    private Double heelWedgeDeg;       // Theta_wedge_deg (0 - 6 deg)
    private Double heelCupDepthMm;     // D_cup_mm (10 - 20 mm)
    private Double metaDomeMm;         // T_meta_mm (0 - 4.5 mm)
    private Double shoreArchA;         // Shore_arch_A (40 - 75 Shore A)
    private Double shoreHeelA;         // Shore_heel_A (35 - 55 Shore A)
    private Double shoreForeA;         // Shore_fore_A (30 - 48 Shore A)
}
