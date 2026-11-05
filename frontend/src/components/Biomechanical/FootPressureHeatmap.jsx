import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

// Anatomical sensor definition according to 1-2-2-1 strategy (Toeless Plantar Layout)
const SENSOR_META = [
  { id: 'p0', key: 'peakPressureP0', label: 'P0 - Gót Chân (Heel)', role: 'Giai đoạn tiếp đất (Heel strike)', cx: 100, cy: 298, r: 24 },
  { id: 'p4', key: 'peakPressureP4', label: 'P4 - Vòm Trong (Medial Arch)', role: 'Chẩn đoán bàn chân bẹt / vòm cao', cx: 68, cy: 212, r: 18 },
  { id: 'p5', key: 'peakPressureP5', label: 'P5 - Vòm Ngoài (Lateral Arch)', role: 'Chống lật cổ chân ngoài (Supination)', cx: 132, cy: 212, r: 18 },
  { id: 'p2', key: 'peakPressureP2', label: 'P2 - Đốt Bàn I (1st Metatarsal)', role: 'Truyền lực bàn chân trước trong', cx: 66, cy: 134, r: 19 },
  { id: 'p3', key: 'peakPressureP3', label: 'P3 - Đốt Bàn V (5th Metatarsal)', role: 'Ổn định thăng bằng bàn chân trước ngoài', cx: 134, cy: 142, r: 19 },
  { id: 'p1', key: 'peakPressureP1', label: 'P1 - Ức Bàn Chân (Ball of Foot)', role: 'Đệm thịt sau ngón & đẩy mũi chân (Forefoot push-off)', cx: 98, cy: 76, r: 21 },
];

// Biomechanical pressure to color gradient mapping + non-color severity label (WCAG 1.4.1)
const getPressureColor = (kPa) => {
  if (kPa <= 0) {
    return {
      fill: '#e2e8f0',
      stroke: '#94a3b8',
      text: '#475569',
      level: 'Không tải',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      intensity: 0.1,
    };
  }
  if (kPa < 50) {
    return {
      fill: '#38bdf8',
      stroke: '#0284c7',
      text: '#0369a1',
      level: 'Nhẹ',
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
      intensity: 0.35,
    };
  }
  if (kPa < 120) {
    return {
      fill: '#34d399',
      stroke: '#059669',
      text: '#047857',
      level: 'Vừa',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      intensity: 0.6,
    };
  }
  if (kPa < 220) {
    return {
      fill: '#fbbf24',
      stroke: '#d97706',
      text: '#b45309',
      level: 'Cao',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      intensity: 0.85,
    };
  }
  return {
    fill: '#f43f5e',
    stroke: '#e11d48',
    text: '#be123c',
    level: 'Đỉnh tải',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    intensity: 1.0,
  };
};

export const FootPressureHeatmap = ({ isOpen, onClose, session, footsteps = [] }) => {
  const [selectedStepIndex, setSelectedStepIndex] = useState(0);
  const [hoveredSensor, setHoveredSensor] = useState(null);
  const [selectedSensor, setSelectedSensor] = useState('p4');

  const hasSteps = footsteps && footsteps.length > 0;

  // Escape key to close and Left/Right arrow keys to step through footsteps
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (hasSteps && footsteps.length > 1) {
        if (e.key === 'ArrowLeft') {
          setSelectedStepIndex((prev) => Math.max(0, prev - 1));
        } else if (e.key === 'ArrowRight') {
          setSelectedStepIndex((prev) => Math.min(footsteps.length - 1, prev + 1));
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, hasSteps, footsteps.length]);

  if (!isOpen) return null;

  // Selected footstep or fallback averages
  const currentStep = hasSteps ? footsteps[selectedStepIndex] : null;

  // Sensor pressure values (kPa)
  const pressures = {
    p0: currentStep ? currentStep.peakPressureP0 || 0 : 280.0,
    p1: currentStep ? currentStep.peakPressureP1 || 0 : 240.0,
    p2: currentStep ? currentStep.peakPressureP2 || 0 : 210.0,
    p3: currentStep ? currentStep.peakPressureP3 || 0 : 160.0,
    p4: currentStep ? currentStep.peakPressureP4 || 0 : 95.0, // High medial arch pressure indicates flatfoot
    p5: currentStep ? currentStep.peakPressureP5 || 0 : 70.0,
  };

  const totalPressure = Object.values(pressures).reduce((a, b) => a + b, 0);
  const maxPressure = Math.max(...Object.values(pressures), 1);

  // Cavanagh & Rodgers Arch Index approximation: Midfoot (P4+P5) / Total
  const midfootPressure = pressures.p4 + pressures.p5;
  const archIndex = totalPressure > 0 ? (midfootPressure / totalPressure).toFixed(2) : '0.24';

  let archDiagnosis = {
    text: 'Vòm Bình Thường (Normal Arch)',
    badgeColor: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    description: 'Tỷ lệ tải trọng giữa bàn chân trước, vòm và gót nằm trong ngưỡng cân bằng sinh học tiêu chuẩn.',
  };

  const aiVal = parseFloat(archIndex);
  if (aiVal > 0.26) {
    archDiagnosis = {
      text: 'Bàn Chân Bẹt (Flatfoot / Pes Planus)',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      description: 'Áp lực tiếp xúc tại vòm trong (P4) tăng cao bất thường; khuyến nghị bổ sung đệm nâng vòm 15-20mm.',
    };
  } else if (aiVal < 0.18) {
    archDiagnosis = {
      text: 'Vòm Chân Cao (High Arch / Pes Cavus)',
      badgeColor: 'text-sky-800 bg-sky-50 border-sky-200',
      description: 'Vùng vòm chân chịu lực rất thấp, áp lực tập trung dồn vào gót chân và chỏm đốt bàn chân trước.',
    };
  }

  const activeSensorId = hoveredSensor || selectedSensor;
  const activeSensorMeta = SENSOR_META.find((s) => s.id === activeSensorId) || SENSOR_META[0];
  const activeSensorKpa = pressures[activeSensorMeta.id] || 0;
  const activeSensorColor = getPressureColor(activeSensorKpa);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="heatmap-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-cyan-950 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h3 id="heatmap-modal-title" className="text-base font-bold tracking-tight">
                Bản Đồ Áp Lực Dáng Đi FSR (Gait Heatmap 2D)
              </h3>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-semibold border border-slate-700 tabular-nums">
                {session?.id || 'PHIÊN ĐO LÂM SÀNG'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Chiến lược bố trí 6 cảm biến 1-2-2-1 & phân tích định lượng chỉ số vòm Cavanagh & Rodgers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bản đồ áp lực"
            className="text-slate-300 hover:text-white p-2 rounded-lg hover:bg-white/10 transition min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Step Selector Ribbon if multiple steps available */}
        {hasSteps && footsteps.length > 1 && (
          <div className="px-6 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center space-x-2 font-medium text-slate-700 tabular-nums">
              <span>Bước Chân Đo:</span>
              <span className="font-mono font-bold text-slate-900">
                {selectedStepIndex + 1} / {footsteps.length}
              </span>
              <span className="text-slate-600 font-mono">
                ({currentStep?.durationMs || 0} ms • {currentStep?.footSide === 'left' ? 'Chân Trái' : 'Chân Phải'})
              </span>
            </div>
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                aria-label="Bước chân trước"
                disabled={selectedStepIndex === 0}
                onClick={() => setSelectedStepIndex((prev) => Math.max(0, prev - 1))}
                className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Bước chân tiếp theo"
                disabled={selectedStepIndex === footsteps.length - 1}
                onClick={() => setSelectedStepIndex((prev) => Math.min(footsteps.length - 1, prev + 1))}
                className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Modal Main Content */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: 2D Anatomical Foot Insole Visualizer */}
          <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Bình Diện Lót Giày (Right Foot Plantar View)
            </div>
            <p className="text-[11px] text-slate-500 mb-2 text-center">
              Nhấn hoặc dùng phím Tab vào từng điểm cảm biến để xem chi tiết
            </p>

            <div className="relative w-48 h-80 flex items-center justify-center">
              {/* Foot sole SVG contour */}
              <svg
                viewBox="0 0 200 360"
                className="w-full h-full drop-shadow-xs"
                role="img"
                aria-label="Bản đồ 6 cảm biến áp lực lòng bàn chân"
              >
                <defs>
                  {/* Subtle insole outer boundary */}
                  <linearGradient id="insoleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f1f5f9" />
                    <stop offset="100%" stopColor="#e2e8f0" />
                  </linearGradient>

                  {/* Hotspot radial gradient */}
                  {SENSOR_META.map((s) => {
                    const kPa = pressures[s.id] || 0;
                    const color = getPressureColor(kPa);
                    return (
                      <radialGradient key={`grad-${s.id}`} id={`grad-${s.id}`} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor={color.fill} stopOpacity="0.9" />
                        <stop offset="60%" stopColor={color.fill} stopOpacity="0.6" />
                        <stop offset="100%" stopColor={color.fill} stopOpacity="0.0" />
                      </radialGradient>
                    );
                  })}
                </defs>

                {/* Right Foot Biomechanical Outsole Contour */}
                <path
                  d="M 100 20
                     C 130 20, 150 45, 150 85
                     C 150 120, 145 150, 142 180
                     C 140 215, 136 250, 130 280
                     C 125 315, 115 340, 100 340
                     C 85 340, 75 315, 70 280
                     C 65 245, 58 210, 60 170
                     C 62 130, 52 90, 68 45
                     C 76 25, 90 20, 100 20 Z"
                  fill="url(#insoleGrad)"
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />

                {/* Subtle Toe-Crease Reference Curve (separating toes from Ball of Foot) */}
                <path
                  d="M 63 52 Q 102 42 146 62"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />

                {/* Subtle Arch Inset Reference Curve */}
                <path
                  d="M 68 135 Q 82 210 70 280"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />

                {/* Sensor Hotspot Halos & Indicators (Keyboard & Pointer Accessible) */}
                {SENSOR_META.map((s) => {
                  const kPa = pressures[s.id] || 0;
                  const color = getPressureColor(kPa);
                  const isActive = activeSensorId === s.id;

                  return (
                    <g
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${s.label}: ${Math.round(kPa)} kPa (${color.level})`}
                      aria-pressed={selectedSensor === s.id}
                      className="cursor-pointer transition-all duration-150 focus:outline-none"
                      onMouseEnter={() => setHoveredSensor(s.id)}
                      onMouseLeave={() => setHoveredSensor(null)}
                      onFocus={() => setSelectedSensor(s.id)}
                      onClick={() => setSelectedSensor(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSensor(s.id);
                        }
                      }}
                    >
                      {/* Outer soft halo */}
                      <circle
                        cx={s.cx}
                        cy={s.cy}
                        r={s.r * (isActive ? 1.65 : 1.35)}
                        fill={`url(#grad-${s.id})`}
                      />

                      {/* Hard sensor pad border */}
                      <circle
                        cx={s.cx}
                        cy={s.cy}
                        r={s.r * (isActive ? 1.15 : 1.0)}
                        fill={color.fill}
                        stroke={isActive ? '#0f172a' : color.stroke}
                        strokeWidth={isActive ? 3 : 2}
                      />

                      {/* Text label inside pad */}
                      <text
                        x={s.cx}
                        y={s.cy + 4}
                        textAnchor="middle"
                        fontSize={isActive ? '11' : '9.5'}
                        fontWeight="bold"
                        fill="#0f172a"
                      >
                        {Math.round(kPa)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Active Sensor Callout Box */}
            <div className="w-full mt-3 p-2.5 bg-white rounded-lg border border-slate-200 text-xs flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-900">{activeSensorMeta.label}</div>
                <div className="text-[11px] text-slate-600">{activeSensorMeta.role}</div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <div className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  {Math.round(activeSensorKpa)} kPa
                </div>
                <span className={`inline-block text-[10px] px-1.5 py-0.2 rounded border font-semibold ${activeSensorColor.badgeClass}`}>
                  {activeSensorColor.level}
                </span>
              </div>
            </div>

            {/* Colorbar Scale Legend */}
            <div className="w-full mt-3 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between text-[10px] text-slate-600 font-mono tabular-nums mb-1">
                <span>0 kPa (Nhẹ)</span>
                <span>120 kPa (Vừa)</span>
                <span>220+ kPa (Đỉnh)</span>
              </div>
              <div className="h-2 rounded-full w-full bg-gradient-to-r from-slate-200 via-sky-400 via-emerald-400 via-amber-400 to-rose-500" />
            </div>
          </div>

          {/* Right: Quantitative Biomechanical Data & Clinical Analysis */}
          <div className="md:col-span-7 space-y-4">
            {/* Cavanagh & Rodgers Arch Index Card */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                  Đánh Giá Chỉ Số Vòm (Cavanagh & Rodgers Arch Index)
                </span>
                <div className="flex items-baseline flex-wrap gap-2 mt-1">
                  <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">{archIndex}</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-md font-semibold border ${archDiagnosis.badgeColor}`}>
                    {archDiagnosis.text}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-700 mt-2 leading-relaxed font-sans">
                {archDiagnosis.description}
              </p>
            </div>

            {/* 6 Sensor Data Breakdown Table */}
            <div>
              <div className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>
                  Bảng Phân Bố Áp Lực 6 Điểm FSR (1-2-2-1)
                </span>
                <span className="text-[11px] font-normal text-slate-600 tabular-nums">
                  Tổng áp lực: <span className="font-mono font-bold text-slate-900">{Math.round(totalPressure)} kPa</span>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 text-[11px] font-semibold uppercase">
                      <th scope="col" className="py-2.5 px-3">Cảm Biến</th>
                      <th scope="col" className="py-2.5 px-3">Vị Trí Giải Phẫu</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Áp Lực (kPa)</th>
                      <th scope="col" className="py-2.5 px-3 text-right">Tỷ Trọng (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SENSOR_META.map((s) => {
                      const kPa = pressures[s.id] || 0;
                      const percent = totalPressure > 0 ? ((kPa / totalPressure) * 100).toFixed(1) : '0.0';
                      const barWidth = Math.min(100, Math.round((kPa / maxPressure) * 100));
                      const color = getPressureColor(kPa);
                      const isActive = activeSensorId === s.id;

                      return (
                        <tr
                          key={s.id}
                          onMouseEnter={() => setHoveredSensor(s.id)}
                          onMouseLeave={() => setHoveredSensor(null)}
                          onClick={() => setSelectedSensor(s.id)}
                          className={`cursor-pointer transition ${
                            isActive ? 'bg-cyan-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                            <div className="flex items-center">
                              <span
                                className="w-2.5 h-2.5 rounded-full mr-2 shrink-0"
                                style={{ backgroundColor: color.fill }}
                                aria-hidden="true"
                              />
                              <span>{s.label.split(' - ')[0]}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            <div className="font-medium text-slate-900">{s.label.split(' - ')[1]}</div>
                            <div className="text-[10px] text-slate-500">{s.role}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            <div>
                              {Math.round(kPa)} <span className="text-[10px] text-slate-500 font-normal">kPa</span>
                            </div>
                            <span className={`inline-block text-[9px] px-1.5 py-0.2 rounded border font-sans font-semibold ${color.badgeClass}`}>
                              {color.level}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums w-28">
                            <div>{percent}%</div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                              <div
                                className="h-full rounded-full transition-all duration-200"
                                style={{ width: `${barWidth}%`, backgroundColor: color.stroke }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Prescriptive Recommendation Note */}
            <div className="p-3.5 bg-cyan-50/70 border border-cyan-200 rounded-xl text-xs text-slate-800 leading-relaxed">
              <span className="font-bold text-cyan-950">Đề xuất kỹ thuật viên CAD / In 3D:</span>{' '}
              {aiVal > 0.26
                ? 'Kê toa lót giày TPU shore 85A kết hợp khối nâng vòm trong (medial arch wedge) 18mm để triệt tiêu tải trọng sập vòm P4.'
                : aiVal < 0.18
                ? 'Kê toa đệm giảm chấn gót P0 (Heel cushion) và đệm bàn chân trước EVA shore 40A.'
                : 'Dáng đi cân bằng, phù hợp với mẫu lót giày hỗ trợ vận động tiêu chuẩn.'}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-cyan-700 hover:bg-cyan-800 text-white rounded-lg text-xs font-semibold transition min-h-[38px]"
          >
            Đóng Xem Bản Đồ
          </button>
        </div>
      </div>
    </div>
  );
};
