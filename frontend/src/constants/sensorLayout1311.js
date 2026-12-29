/**
 * Quy chuẩn Sơ đồ 6 Cảm biến 1-3-1-1 Tam giác (Đỉnh P3 hướng gần P5) — Chân Phải EU 41–43.
 * Đồng bộ 1:1 với sensor_config_1311_right.json (tấm rộng 14 cm, neo gót Y = 0).
 */

export const SENSOR_LAYOUT_CODE = '1-3-1-1-TRIANGLE-RIGHT-41-43';
export const SENSOR_LAYOUT_DISPLAY = 'Sơ đồ 1-3-1-1 Tam giác (Chân Phải EU 41–43)';

export const SENSOR_LAYOUT_1311 = [
  {
    id: 'p0',
    key: 'peakPressureP0',
    shortLabel: 'Gót chân (p0)',
    label: 'Gót Chân (Heel)',
    model: 'RP-S40-ST',
    shape: 'square',
    sizeText: 'Vuông 40×40 mm',
    padCm: '(7.0, 3.5) cm',
    role: 'Vùng chịu lực tiếp đất gót chân (Calcaneus)',
    cx: 100,
    cy: 298,
    r: 19,
    sx: 29,
    sy: 32,
  },
  {
    id: 'p1',
    key: 'peakPressureP1',
    shortLabel: 'Khớp ngón cái (p1)',
    label: 'Khớp Ngón Cái (MT1)',
    model: 'RP-S40-ST',
    shape: 'square',
    sizeText: 'Vuông 40×40 mm',
    padCm: '(6.0, 19.5) cm',
    role: 'Vùng đẩy lực bàn chân trước (1st Metatarsal)',
    cx: 72,
    cy: 108,
    r: 18,
    sx: 27,
    sy: 28,
  },
  {
    id: 'p2',
    key: 'peakPressureP2',
    shortLabel: 'Vòm trước (p2)',
    label: 'Vòm Trước (Ant. Medial)',
    model: 'RP-C18.4-ST',
    shape: 'circle',
    sizeText: 'Tròn Ø18.4 mm',
    padCm: '(6.2, 15.0) cm',
    role: 'Đỉnh trước cụm tam giác vòm dọc trong',
    cx: 75,
    cy: 162,
    r: 13,
    sx: 20,
    sy: 24,
  },
  {
    id: 'p3',
    key: 'peakPressureP3',
    shortLabel: 'Đỉnh vòm P3 (p3)',
    label: 'Đỉnh Vòm Gần P5 (Apex)',
    model: 'RP-C18.4-ST',
    shape: 'circle',
    sizeText: 'Tròn Ø18.4 mm',
    padCm: '(7.8, 11.5) cm',
    role: 'Đỉnh tam giác vòm hướng sang P5 — phát hiện sụp vòm',
    cx: 104,
    cy: 206,
    r: 13,
    sx: 21,
    sy: 24,
  },
  {
    id: 'p4',
    key: 'peakPressureP4',
    shortLabel: 'Vòm sau (p4)',
    label: 'Vòm Sau (Post. Medial)',
    model: 'RP-C18.4-ST',
    shape: 'circle',
    sizeText: 'Tròn Ø18.4 mm',
    padCm: '(6.2, 8.0) cm',
    role: 'Đỉnh sau cụm tam giác vòm dọc trong',
    cx: 75,
    cy: 248,
    r: 13,
    sx: 20,
    sy: 24,
  },
  {
    id: 'p5',
    key: 'peakPressureP5',
    shortLabel: 'Rìa ngoài (p5)',
    label: 'Rìa Ngoài (Cuboid)',
    model: 'RP-C18.4-ST',
    shape: 'circle',
    sizeText: 'Tròn Ø18.4 mm',
    padCm: '(10.2, 11.5) cm',
    role: 'Vùng rìa ngoài bàn chân giữa đối chứng vòm',
    cx: 136,
    cy: 206,
    r: 13,
    sx: 22,
    sy: 34,
  },
];

// Thứ tự hiển thị trên UI (từ mũi -> cụm tam giác vòm -> rìa ngoài -> gót)
export const SENSOR_DISPLAY_ORDER = ['p1', 'p2', 'p3', 'p4', 'p5', 'p0'];

export const ORDERED_SENSORS_1311 = SENSOR_DISPLAY_ORDER.map((id) =>
  SENSOR_LAYOUT_1311.find((s) => s.id === id)
);

export const CAD_SPEC_FIELDS = [
  {
    key: 'archHeightMm',
    snakeKey: 'H_arch_mm',
    label: 'Chiều cao nâng vòm',
    symbol: 'H_arch',
    unit: 'mm',
    range: '8 – 24 mm',
  },
  {
    key: 'heelWedgeDeg',
    snakeKey: 'Theta_wedge_deg',
    label: 'Góc nêm gót trong',
    symbol: 'θ_wedge',
    unit: '°',
    range: '0 – 6°',
  },
  {
    key: 'heelCupDepthMm',
    snakeKey: 'D_cup_mm',
    label: 'Độ sâu chén ôm gót',
    symbol: 'D_cup',
    unit: 'mm',
    range: '10 – 20 mm',
  },
  {
    key: 'metaDomeMm',
    snakeKey: 'T_meta_mm',
    label: 'Đệm chỏm ngón cái',
    symbol: 'T_meta',
    unit: 'mm',
    range: '0 – 4.5 mm',
  },
  {
    key: 'shoreArchA',
    snakeKey: 'Shore_arch_A',
    label: 'Độ cứng vùng vòm',
    symbol: 'Shore_arch',
    unit: 'Shore A',
    range: '40 – 75 A',
  },
  {
    key: 'shoreHeelA',
    snakeKey: 'Shore_heel_A',
    label: 'Độ cứng vùng gót',
    symbol: 'Shore_heel',
    unit: 'Shore A',
    range: '35 – 55 A',
  },
  {
    key: 'shoreForeA',
    snakeKey: 'Shore_fore_A',
    label: 'Độ cứng vùng mũi',
    symbol: 'Shore_fore',
    unit: 'Shore A',
    range: '30 – 48 A',
  },
];

export function normalizeCadSpec(raw) {
  if (!raw) return null;
  const pick = (camel, snake) => {
    const val = raw[camel] ?? raw[snake];
    return val != null && !Number.isNaN(Number(val)) ? Number(val) : null;
  };
  const spec = {
    archHeightMm: pick('archHeightMm', 'H_arch_mm'),
    heelWedgeDeg: pick('heelWedgeDeg', 'Theta_wedge_deg'),
    heelCupDepthMm: pick('heelCupDepthMm', 'D_cup_mm'),
    metaDomeMm: pick('metaDomeMm', 'T_meta_mm'),
    shoreArchA: pick('shoreArchA', 'Shore_arch_A'),
    shoreHeelA: pick('shoreHeelA', 'Shore_heel_A'),
    shoreForeA: pick('shoreForeA', 'Shore_fore_A'),
  };
  const hasAny = Object.values(spec).some((v) => v != null);
  return hasAny ? spec : null;
}

export function getArchDiagnosisMeta(archClass, archIndex) {
  let cls = archClass;
  if (cls == null && archIndex != null) {
    const ai = Number(archIndex);
    if (ai > 0.26) cls = 2;
    else if (ai < 0.21) cls = 0;
    else cls = 1;
  }

  if (cls === 2) {
    return {
      archClass: 2,
      text: 'Bàn Chân Bẹt (Pes Planus)',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      description:
        'Áp lực tiếp xúc tại cụm tam giác vòm (p2–p3–p4) và rìa ngoài (p5) tăng cao; mô hình khuyến nghị nâng vòm và nêm gót trong để chống sụp vòm.',
    };
  }
  if (cls === 0) {
    return {
      archClass: 0,
      text: 'Vòm Bàn Chân Cao (Pes Cavus)',
      badgeColor: 'text-sky-800 bg-sky-50 border-sky-200',
      description:
        'Cụm cảm biến vòm (p2–p3–p4) chịu lực rất thấp, áp lực tập trung vào gót (p0) và khớp ngón cái (p1); cần đệm giảm chấn gót & mũi.',
    };
  }
  return {
    archClass: 1,
    text: 'Vòm Bàn Chân Bình Thường (Normal Arch)',
    badgeColor: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    description:
      'Phân bổ áp lực giữa gót (p0), cụm tam giác vòm (p2–p3–p4), rìa ngoài (p5) và MT1 (p1) nằm trong ngưỡng giải phẫu cân bằng.',
  };
}

/**
 * Tạo chuỗi mẫu tín hiệu bước chân sinh học 50 Hz (T = 32 mẫu ~ 640 ms)
 * đúng biên dạng cơ sinh học 1-3-1-1: chạm gót (p0) -> lăn qua cụm vòm (p4, p3, p5, p2) -> đẩy mũi (p1).
 */
export function buildRealistic1311Samples(
  peakPressures = { p0: 169, p1: 95, p2: 20, p3: 18, p4: 19, p5: 51 },
  nSamples = 32,
  fsHz = 50,
  baseTimestampMs = Date.now()
) {
  const dtMs = Math.round(1000 / fsHz);
  const samples = [];
  for (let i = 0; i < nSamples; i += 1) {
    const u = i / Math.max(1, nSamples - 1);
    const heel = Math.exp(-((u - 0.22) ** 2) / (2 * 0.14 ** 2));
    const mid = Math.exp(-((u - 0.5) ** 2) / (2 * 0.18 ** 2));
    const toe = Math.exp(-((u - 0.78) ** 2) / (2 * 0.14 ** 2));
    samples.push({
      timestampMs: baseTimestampMs + i * dtMs,
      p0: Math.round((Number(peakPressures.p0) || 0) * heel * 10) / 10,
      p1: Math.round((Number(peakPressures.p1) || 0) * toe * 10) / 10,
      p2: Math.round((Number(peakPressures.p2) || 0) * (0.6 * mid + 0.4 * toe) * 10) / 10,
      p3: Math.round((Number(peakPressures.p3) || 0) * mid * 10) / 10,
      p4: Math.round((Number(peakPressures.p4) || 0) * (0.4 * heel + 0.6 * mid) * 10) / 10,
      p5: Math.round((Number(peakPressures.p5) || 0) * mid * 10) / 10,
    });
  }
  return samples;
}
