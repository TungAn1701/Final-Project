import React, { useEffect, useId, useRef } from 'react';
import { SENSOR_LAYOUT_1311 } from '../../constants/sensorLayout1311';

/**
 * 6-point anatomical sensor coordinates in 200x360 viewBox space
 * Strategy 1-3-1-1 Inverted Triangle (Apex P3 near P5) — Right Foot EU 41-43.
 * Medial on left (smaller X), Lateral on right (larger X).
 */
export const THERMAL_SENSOR_NODES = SENSOR_LAYOUT_1311;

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

const CONTOUR_LEVELS = [30, 65, 105, 145, 175];
const MAX_KPA = 195;

const GRID_W = 140;
const GRID_H = 252;

function renderThermalField(ctx, pressures) {
  const p0 = Math.max(0, Number(pressures?.p0) || 0);
  const p1 = Math.max(0, Number(pressures?.p1) || 0);
  const p2 = Math.max(0, Number(pressures?.p2) || 0);
  const p3 = Math.max(0, Number(pressures?.p3) || 0);
  const p4 = Math.max(0, Number(pressures?.p4) || 0);
  const p5 = Math.max(0, Number(pressures?.p5) || 0);

  // Subtle organic anatomical forefoot continuation derived from MT1 (p1) & Cuboid (p5)
  const lateralForefoot = p1 * 0.42 + p5 * 0.28;
  const halluxTip = p1 * 0.52;

  const kernels = [
    // 6 real Strategy 1-3-1-1 Inverted Triangle sensors
    { cx: 100, cy: 298, amp: p0, inv2sx2: 1 / (2 * 28 * 28), inv2sy2: 1 / (2 * 31 * 31) }, // p0 Heel
    { cx: 72, cy: 108, amp: p1, inv2sx2: 1 / (2 * 25 * 25), inv2sy2: 1 / (2 * 27 * 27) },  // p1 MT1
    { cx: 75, cy: 162, amp: p2 * 1.45, inv2sx2: 1 / (2 * 20 * 20), inv2sy2: 1 / (2 * 23 * 23) }, // p2 Ant Medial
    { cx: 104, cy: 206, amp: p3 * 1.65, inv2sx2: 1 / (2 * 21 * 21), inv2sy2: 1 / (2 * 24 * 24) }, // p3 Apex near P5
    { cx: 75, cy: 248, amp: p4 * 1.45, inv2sx2: 1 / (2 * 20 * 20), inv2sy2: 1 / (2 * 23 * 23) }, // p4 Post Medial
    { cx: 136, cy: 206, amp: p5 * 1.35, inv2sx2: 1 / (2 * 21 * 21), inv2sy2: 1 / (2 * 34 * 34) }, // p5 Lateral Cuboid
    // Organic forefoot continuity
    { cx: 80, cy: 56, amp: halluxTip, inv2sx2: 1 / (2 * 20 * 20), inv2sy2: 1 / (2 * 20 * 20) },
    { cx: 124, cy: 118, amp: lateralForefoot, inv2sx2: 1 / (2 * 24 * 24), inv2sy2: 1 / (2 * 26 * 26) },
  ];

  const field = new Float32Array(GRID_W * GRID_H);
  const scaleX = 200 / GRID_W;
  const scaleY = 360 / GRID_H;

  for (let gy = 0; gy < GRID_H; gy++) {
    const vy = (gy + 0.5) * scaleY;
    const rowOff = gy * GRID_W;
    for (let gx = 0; gx < GRID_W; gx++) {
      const vx = (gx + 0.5) * scaleX;
      let val = 10; // Cool ambient blue base inside sole
      for (let k = 0; k < kernels.length; k++) {
        const kn = kernels[k];
        if (kn.amp <= 0.4) continue;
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
 * with Strategy 1-3-1-1 Inverted Triangle geometry (square RP-S40-ST at p0/p1, circular RP-C18.4-ST at p2..p5).
 */
export const ThermalFootMap = ({
  pressures = { p0: 170, p1: 96, p2: 19, p3: 5, p4: 12, p5: 20 },
  footSide = 'right',
  className = 'w-48 h-80',
  interactive = false,
  activeSensorId = null,
  onSelectSensor,
  onHoverSensor,
  isScanning = false,
  ariaLabel = 'Bản đồ nhiệt áp lực gan bàn chân 6 điểm sơ đồ 1-3-1-1 Tam giác',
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
        if (Math.abs(diff) > 0.5) {
          cur[k] += diff * 0.22;
          maxDiff = Math.max(maxDiff, Math.abs(diff));
        } else {
          cur[k] = target[k];
        }
      }

      renderThermalField(ctx, cur);

      if (maxDiff > 0.5) {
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

  const renderShape = (node, extraR, stroke, strokeWidth, strokeOpacity = 1, dashArray = undefined, extraClass = '') => {
    if (node.shape === 'square') {
      const half = node.r + extraR;
      return (
        <rect
          x={node.cx - half}
          y={node.cy - half}
          width={half * 2}
          height={half * 2}
          rx={5}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeOpacity={strokeOpacity}
          strokeDasharray={dashArray}
          className={extraClass}
        />
      );
    }
    return (
      <circle
        cx={node.cx}
        cy={node.cy}
        r={node.r + extraR}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        strokeDasharray={dashArray}
        className={extraClass}
      />
    );
  };

  return (
    <div className={`relative select-none flex items-center justify-center ${className}`}>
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
        <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path d={FOOT_SILHOUETTE_PATH} transform="scale(0.005, 0.0027777778)" />
            </clipPath>
          </defs>
        </svg>

        {/* Crisp SVG Overlay: Foot Outline + 1-3-1-1 Inverted Triangle Geometry + 6 Sensor Rings */}
        <svg
          viewBox="0 0 200 360"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-sm"
          role="img"
          aria-label={ariaLabel}
        >
          {/* Strategy 1-3-1-1 Inverted Triangle guide (p2 - p3 - p4) & lateral reference (p3 - p5) */}
          <polygon
            points="75,162 104,206 75,248"
            fill="rgba(255,255,255,0.08)"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeDasharray="3 3"
            strokeOpacity="0.6"
            pointerEvents="none"
          />
          <line
            x1={104}
            y1={206}
            x2={136}
            y2={206}
            stroke="#FFFFFF"
            strokeWidth="1.1"
            strokeDasharray="2 3"
            strokeOpacity="0.5"
            pointerEvents="none"
          />

          {/* Crisp Foot Silhouette Border */}
          <path
            d={FOOT_SILHOUETTE_PATH}
            fill="none"
            stroke={isScanning ? '#0D9488' : '#0F172A'}
            strokeWidth={isScanning ? '3.2' : '2.6'}
            strokeLinejoin="round"
          />

          {/* 6 Sensor Shapes (Square RP-S40-ST for p0, p1; Circle RP-C18.4-ST for p2..p5) */}
          {THERMAL_SENSOR_NODES.map((node) => {
            const isActive = interactive && activeSensorId === node.id;
            const kPa = Math.round(Number(pressures?.[node.id]) || 0);

            if (!interactive) {
              return (
                <g key={node.id} pointerEvents="none">
                  {renderShape(node, 1.2, '#0F172A', '3.2', 0.45)}
                  {renderShape(node, 0, '#FFFFFF', '2.3', 1, undefined, isScanning ? 'animate-pulse' : '')}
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
                <circle cx={node.cx} cy={node.cy} r={node.r + 7} fill="transparent" />
                {isActive && renderShape(node, 5, '#FFFFFF', '2', 0.95, '4 3')}
                {renderShape(node, isActive ? 2.2 : 1.2, '#0F172A', isActive ? '4.2' : '3.2', isActive ? 0.65 : 0.45)}
                {renderShape(node, isActive ? 1 : 0, '#FFFFFF', isActive ? '3.2' : '2.3', 1)}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
