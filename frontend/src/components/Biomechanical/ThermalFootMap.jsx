import React, { useEffect, useId, useRef } from 'react';

/**
 * 6-point anatomical sensor coordinates in 200x360 viewBox space (Strategy 1-2-2-1).
 * Matches the smooth plantar foot silhouette below (Medial on left, Lateral on right).
 */
export const THERMAL_SENSOR_NODES = [
  { id: 'p1', label: 'Ngón chân cái (Hallux)', cx: 88, cy: 62, r: 15, sx: 22, sy: 22 },
  { id: 'p2', label: 'Ức bàn chân trong (MT1)', cx: 68, cy: 122, r: 16, sx: 26, sy: 28 },
  { id: 'p3', label: 'Ức bàn chân ngoài (MT5)', cx: 132, cy: 132, r: 16, sx: 25, sy: 28 },
  { id: 'p4', label: 'Vòm dọc trong', cx: 74, cy: 205, r: 15, sx: 22, sy: 30 },
  { id: 'p5', label: 'Vòm dọc ngoài', cx: 128, cy: 205, r: 15, sx: 23, sy: 40 },
  { id: 'p0', label: 'Gót chân (Calcaneus)', cx: 99, cy: 294, r: 18, sx: 30, sy: 34 },
];

/**
 * Smooth anatomical right/left insole silhouette in 200x360 viewBox
 * (Medial arch indent on left, lateral edge on right, rounded forefoot & heel).
 */
const FOOT_SILHOUETTE_PATH =
  'M 94 18 ' +
  'C 122 18, 146 38, 152 72 ' +
  'C 158 106, 156 140, 150 176 ' +
  'C 145 212, 141 250, 134 286 ' +
  'C 128 320, 117 342, 99 342 ' +
  'C 81 342, 69 322, 64 290 ' +
  'C 59 258, 64 226, 62 192 ' +
  'C 60 160, 48 134, 48 104 ' +
  'C 48 64, 65 18, 94 18 Z';

const COLOR_STOPS = [
  { t: 0.0, rgb: [30, 58, 138] },    // #1E3A8A Deep Navy Blue
  { t: 0.18, rgb: [2, 132, 199] },   // #0284C7 Cool Cyan Blue
  { t: 0.36, rgb: [16, 185, 129] },  // #10B981 Emerald Green
  { t: 0.58, rgb: [250, 204, 21] },  // #FACC15 Bright Yellow
  { t: 0.78, rgb: [249, 115, 22] },  // #F97316 Fiery Orange
  { t: 1.0, rgb: [220, 38, 38] },    // #DC2626 Crimson Red
];

// Precompute 256-entry RGB lookup table for ultra-fast real-time rendering
const COLOR_LUT = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = COLOR_STOPS[0];
    let s1 = COLOR_STOPS[COLOR_STOPS.length - 1];
    for (let k = 0; k < COLOR_STOPS.length - 1; k++) {
      if (t >= COLOR_STOPS[k].t && t <= COLOR_STOPS[k + 1].t) {
        s0 = COLOR_STOPS[k];
        s1 = COLOR_STOPS[k + 1];
        break;
      }
    }
    const span = Math.max(1e-6, s1.t - s0.t);
    const f = (t - s0.t) / span;
    lut[i * 3] = Math.round(s0.rgb[0] + (s1.rgb[0] - s0.rgb[0]) * f);
    lut[i * 3 + 1] = Math.round(s0.rgb[1] + (s1.rgb[1] - s0.rgb[1]) * f);
    lut[i * 3 + 2] = Math.round(s0.rgb[2] + (s1.rgb[2] - s0.rgb[2]) * f);
  }
  return lut;
})();

const CONTOUR_LEVELS = [50, 100, 155, 210, 245];
const MAX_KPA = 275;

// Offscreen computation resolution (smooth & fast, scaled crisply into 200x360)
const GRID_W = 140;
const GRID_H = 252;

function renderThermalField(ctx, pressures) {
  const p0 = Math.max(0, Number(pressures?.p0) || 0);
  const p1 = Math.max(0, Number(pressures?.p1) || 0);
  const p2 = Math.max(0, Number(pressures?.p2) || 0);
  const p3 = Math.max(0, Number(pressures?.p3) || 0);
  const p4 = Math.max(0, Number(pressures?.p4) || 0);
  const p5 = Math.max(0, Number(pressures?.p5) || 0);

  // Build organic hotspots from the 6 real sensor readings + subtle anatomical forefoot bridge
  const mtBridge = (p2 + p3) * 0.42;
  const lesserToes = (p1 * 0.36 + p3 * 0.2);

  const kernels = [
    { cx: 99, cy: 294, amp: p0, inv2sx2: 1 / (2 * 27 * 27), inv2sy2: 1 / (2 * 31 * 31) },
    { cx: 88, cy: 62, amp: p1, inv2sx2: 1 / (2 * 21 * 21), inv2sy2: 1 / (2 * 21 * 21) },
    { cx: 68, cy: 122, amp: p2, inv2sx2: 1 / (2 * 24 * 24), inv2sy2: 1 / (2 * 27 * 27) },
    { cx: 100, cy: 125, amp: mtBridge, inv2sx2: 1 / (2 * 26 * 26), inv2sy2: 1 / (2 * 23 * 23) },
    { cx: 132, cy: 132, amp: p3, inv2sx2: 1 / (2 * 23 * 23), inv2sy2: 1 / (2 * 27 * 27) },
    { cx: 122, cy: 76, amp: lesserToes, inv2sx2: 1 / (2 * 22 * 22), inv2sy2: 1 / (2 * 16 * 16) },
    { cx: 74, cy: 205, amp: p4, inv2sx2: 1 / (2 * 21 * 21), inv2sy2: 1 / (2 * 28 * 28) },
    { cx: 128, cy: 205, amp: p5, inv2sx2: 1 / (2 * 21 * 21), inv2sy2: 1 / (2 * 38 * 38) },
  ];

  const field = new Float32Array(GRID_W * GRID_H);
  const scaleX = 200 / GRID_W;
  const scaleY = 360 / GRID_H;

  for (let gy = 0; gy < GRID_H; gy++) {
    const vy = (gy + 0.5) * scaleY;
    const rowOff = gy * GRID_W;
    for (let gx = 0; gx < GRID_W; gx++) {
      const vx = (gx + 0.5) * scaleX;
      let val = 14; // Cool ambient blue base inside sole
      for (let k = 0; k < kernels.length; k++) {
        const kn = kernels[k];
        if (kn.amp <= 0.5) continue;
        const dx = vx - kn.cx;
        const dy = vy - kn.cy;
        const exponent = -(dx * dx * kn.inv2sx2 + dy * dy * kn.inv2sy2);
        if (exponent > -7) {
          val += kn.amp * Math.exp(exponent);
        }
      }
      field[rowOff + gx] = val;
    }
  }

  const imgData = ctx.createImageData(GRID_W, GRID_H);
  const data = imgData.data;

  for (let gy = 0; gy < GRID_H; gy++) {
    const rowOff = gy * GRID_W;
    for (let gx = 0; gx < GRID_W; gx++) {
      const idx = rowOff + gx;
      const val = field[idx];
      const norm = Math.max(0, Math.min(1, val / MAX_KPA));
      const lutIdx = Math.round(norm * 255) * 3;
      let r = COLOR_LUT[lutIdx];
      let g = COLOR_LUT[lutIdx + 1];
      let b = COLOR_LUT[lutIdx + 2];

      // Subtle white isobar contour lines (like Figure 1.2)
      if (gx < GRID_W - 1 && gy < GRID_H - 1) {
        const vRight = field[idx + 1];
        const vDown = field[idx + GRID_W];
        for (let c = 0; c < CONTOUR_LEVELS.length; c++) {
          const lvl = CONTOUR_LEVELS[c];
          if (
            (val < lvl && (vRight >= lvl || vDown >= lvl)) ||
            (val >= lvl && (vRight < lvl || vDown < lvl))
          ) {
            r = Math.round(r * 0.62 + 255 * 0.38);
            g = Math.round(g * 0.62 + 255 * 0.38);
            b = Math.round(b * 0.62 + 255 * 0.38);
            break;
          }
        }
      }

      const pIdx = idx * 4;
      data[pIdx] = r;
      data[pIdx + 1] = g;
      data[pIdx + 2] = b;
      data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * ThermalFootMap — Smooth 2D plantar pressure thermal heatmap clipped to foot sole
 * with clean hollow white sensor target rings (no numbers/text inside rings, no colorbar).
 */
export const ThermalFootMap = ({
  pressures = { p0: 250, p1: 165, p2: 225, p3: 175, p4: 35, p5: 90 },
  footSide = 'right',
  className = 'w-48 h-80',
  interactive = false,
  activeSensorId = null,
  onSelectSensor,
  onHoverSensor,
  isScanning = false,
  ariaLabel = 'Bản đồ nhiệt áp lực gan bàn chân 6 điểm',
}) => {
  const canvasRef = useRef(null);
  const currentRef = useRef({
    p0: Number(pressures?.p0) || 0,
    p1: Number(pressures?.p1) || 0,
    p2: Number(pressures?.p2) || 0,
    p3: Number(pressures?.p3) || 0,
    p4: Number(pressures?.p4) || 0,
    p5: Number(pressures?.p5) || 0,
  });
  const rafRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const target = {
      p0: Number(pressures?.p0) || 0,
      p1: Number(pressures?.p1) || 0,
      p2: Number(pressures?.p2) || 0,
      p3: Number(pressures?.p3) || 0,
      p4: Number(pressures?.p4) || 0,
      p5: Number(pressures?.p5) || 0,
    };

    const keys = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];

    const step = () => {
      let maxDiff = 0;
      const cur = currentRef.current;
      for (const k of keys) {
        const diff = target[k] - cur[k];
        if (Math.abs(diff) > 0.6) {
          cur[k] += diff * 0.22;
          maxDiff = Math.max(maxDiff, Math.abs(diff));
        } else {
          cur[k] = target[k];
        }
      }

      renderThermalField(ctx, cur);

      if (maxDiff > 0.6) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [
    pressures?.p0,
    pressures?.p1,
    pressures?.p2,
    pressures?.p3,
    pressures?.p4,
    pressures?.p5,
  ]);

  const rawId = useId();
  const clipId = `foot-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div className={`relative select-none flex items-center justify-center ${className}`}>
      {/* Exact 5:9 (200x360) aspect-locked stage so clipped canvas & SVG border match pixel-for-pixel */}
      <div
        className={`relative h-full max-w-full aspect-[5/9] ${
          footSide === 'left' ? '-scale-x-100' : ''
        }`}
      >
        {/* Clipped 2D Thermal Canvas inside exact SVG Foot Silhouette */}
        <div
          className="w-full h-full relative"
          style={{
            clipPath: `url(#${clipId})`,
          }}
        >
          <canvas
            ref={canvasRef}
            width={GRID_W}
            height={GRID_H}
            className="w-full h-full block"
            aria-hidden="true"
          />
        </div>

        {/* Hidden SVG clipPath definition scaled to objectBoundingBox (0..1) */}
        <svg
          width="0"
          height="0"
          className="absolute pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path
                d={FOOT_SILHOUETTE_PATH}
                transform="scale(0.005, 0.0027777778)"
              />
            </clipPath>
          </defs>
        </svg>

        {/* Crisp SVG Overlay: Foot Outline + Subtle Signal Traces + 6 Hollow White Sensor Rings */}
        <svg
          viewBox="0 0 200 360"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-sm"
          role="img"
          aria-label={ariaLabel}
        >
        {/* Subtle dashed sensor traces converging toward heel BLE connector */}
        {THERMAL_SENSOR_NODES.map((node) => (
          <line
            key={`trace-${node.id}`}
            x1={node.cx}
            y1={node.cy + node.r}
            x2={99}
            y2={339}
            stroke="#FFFFFF"
            strokeWidth="1.1"
            strokeDasharray="3 3"
            strokeOpacity="0.45"
            pointerEvents="none"
          />
        ))}

        {/* Crisp Foot Silhouette Border */}
        <path
          d={FOOT_SILHOUETTE_PATH}
          fill="none"
          stroke={isScanning ? '#0D9488' : '#0F172A'}
          strokeWidth={isScanning ? '3.2' : '2.6'}
          strokeLinejoin="round"
        />

        {/* 6 Clean Hollow White Sensor Target Rings (zero text inside) */}
        {THERMAL_SENSOR_NODES.map((node) => {
          const isActive = interactive && activeSensorId === node.id;
          const kPa = Math.round(Number(pressures?.[node.id]) || 0);

          if (!interactive) {
            return (
              <g key={node.id} pointerEvents="none">
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r + 1.2}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth="3.2"
                  strokeOpacity="0.45"
                />
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  className={isScanning ? 'animate-pulse' : ''}
                />
              </g>
            );
          }

          return (
            <g
              key={node.id}
              role="button"
              tabIndex={0}
              aria-label={`${node.label}: ${kPa} kPa`}
              aria-pressed={isActive}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => onHoverSensor?.(node.id)}
              onMouseLeave={() => onHoverSensor?.(null)}
              onFocus={() => onSelectSensor?.(node.id)}
              onClick={() => onSelectSensor?.(node.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSensor?.(node.id);
                }
              }}
            >
              {/* Transparent hit area so clicking inside the hollow ring works effortlessly */}
              <circle cx={node.cx} cy={node.cy} r={node.r + 6} fill="transparent" />

              {isActive && (
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r + 5.5}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  strokeOpacity="0.95"
                />
              )}
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.r + (isActive ? 2.2 : 1.2)}
                fill="none"
                stroke="#0F172A"
                strokeWidth={isActive ? '4.2' : '3.2'}
                strokeOpacity={isActive ? '0.65' : '0.45'}
              />
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.r + (isActive ? 1 : 0)}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={isActive ? '3.2' : '2.4'}
              />
            </g>
          );
        })}
        </svg>
      </div>
    </div>
  );
};
