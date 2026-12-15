import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { ThermalFootMap } from './ThermalFootMap';

const SENSOR_META = [
  { id: 'p0', key: 'peakPressureP0', label: 'Gót Chân (Heel)', role: 'Vùng chịu lực tiếp đất gót chân', cx: 100, cy: 298, r: 24 },
  { id: 'p4', key: 'peakPressureP4', label: 'Vòm Trong (Medial Arch)', role: 'Đánh giá độ bẹt / độ cao vòm bàn chân', cx: 68, cy: 212, r: 18 },
  { id: 'p5', key: 'peakPressureP5', label: 'Vòm Ngoài (Lateral Arch)', role: 'Giữ cân bằng mép ngoài bàn chân', cx: 132, cy: 212, r: 18 },
  { id: 'p2', key: 'peakPressureP2', label: 'Đốt Bàn Chân Trong', role: 'Truyền lực đẩy bàn chân trước trong', cx: 66, cy: 134, r: 19 },
  { id: 'p3', key: 'peakPressureP3', label: 'Đốt Bàn Chân Ngoài', role: 'Ổn định thăng bằng bàn chân trước ngoài', cx: 134, cy: 142, r: 19 },
  { id: 'p1', key: 'peakPressureP1', label: 'Ức Bàn Chân (Ball of Foot)', role: 'Đệm bàn chân trước khi bước đi', cx: 98, cy: 76, r: 21 },
];

const getPressureColor = (kPa) => {
  if (kPa <= 0) {
    return {
      fill: '#E2E8F0',
      stroke: '#94A3B8',
      text: '#475569',
      level: 'Không tải',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  if (kPa < 50) {
    return {
      fill: '#38BDF8',
      stroke: '#0284C7',
      text: '#0369A1',
      level: 'Nhẹ',
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    };
  }
  if (kPa < 120) {
    return {
      fill: '#10B981',
      stroke: '#059669',
      text: '#047857',
      level: 'Vừa',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (kPa < 220) {
    return {
      fill: '#F59E0B',
      stroke: '#D97706',
      text: '#B45309',
      level: 'Cao',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    fill: '#F43F5E',
    stroke: '#E11D48',
    text: '#BE123C',
    level: 'Đỉnh tải',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  };
};

export const FootPressureHeatmap = ({ isOpen, onClose, session, footsteps = [] }) => {
  const [selectedStepIndex, setSelectedStepIndex] = useState(0);
  const [hoveredSensor, setHoveredSensor] = useState(null);
  const [selectedSensor, setSelectedSensor] = useState('p4');

  const hasSteps = footsteps && footsteps.length > 0;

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

  const currentStep = hasSteps ? footsteps[selectedStepIndex] : null;

  const pressures = {
    p0: currentStep ? currentStep.peakPressureP0 || 0 : 280.0,
    p1: currentStep ? currentStep.peakPressureP1 || 0 : 240.0,
    p2: currentStep ? currentStep.peakPressureP2 || 0 : 210.0,
    p3: currentStep ? currentStep.peakPressureP3 || 0 : 160.0,
    p4: currentStep ? currentStep.peakPressureP4 || 0 : 95.0,
    p5: currentStep ? currentStep.peakPressureP5 || 0 : 70.0,
  };

  const totalPressure = Object.values(pressures).reduce((a, b) => a + b, 0);
  const maxPressure = Math.max(...Object.values(pressures), 1);

  const midfootPressure = pressures.p4 + pressures.p5;
  const archIndex = totalPressure > 0 ? (midfootPressure / totalPressure).toFixed(2) : '0.24';

  let archDiagnosis = {
    text: 'Vòm Bàn Chân Cân Bằng',
    badgeColor: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    description: 'Tỷ lệ tải trọng giữa bàn chân trước, vòm và gót nằm trong ngưỡng cân bằng tiêu chuẩn.',
  };

  const aiVal = parseFloat(archIndex);
  if (aiVal > 0.26) {
    archDiagnosis = {
      text: 'Bàn Chân Bẹt (Flatfoot)',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      description: 'Áp lực tiếp xúc tại vòm trong tăng cao; khuyến nghị sử dụng lót giày có đệm nâng vòm 18mm.',
    };
  } else if (aiVal < 0.18) {
    archDiagnosis = {
      text: 'Vòm Chân Cao (High Arch)',
      badgeColor: 'text-sky-800 bg-sky-50 border-sky-200',
      description: 'Vùng vòm chân chịu lực thấp, áp lực tập trung vào gót chân và bàn chân trước.',
    };
  }

  const activeSensorId = hoveredSensor || selectedSensor;
  const activeSensorMeta = SENSOR_META.find((s) => s.id === activeSensorId) || SENSOR_META[0];
  const activeSensorKpa = pressures[activeSensorMeta.id] || 0;
  const activeSensorColor = getPressureColor(activeSensorKpa);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="heatmap-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-4xl w-full overflow-hidden flex flex-col max-h-[92dvh] text-slate-900">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h3 id="heatmap-modal-title" className="text-base font-extrabold tracking-tight">
                Bản Đồ Áp Lực Lòng Bàn Chân 2D
              </h3>
              {session?.id && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/20 text-white font-bold">
                  {session.id}
                </span>
              )}
              {session?.symmetryPct != null && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-400/25 border border-white/30 text-white font-mono font-bold">
                  Đối xứng {session.symmetryPct}%
                </span>
              )}
            </div>
            <p className="text-xs text-teal-50 mt-0.5">
              Phân tích chi tiết 6 vùng cảm biến áp lực và cấu hình lót giày phù hợp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bản đồ áp lực"
            className="text-teal-50 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Step Selector Ribbon if multiple steps available */}
        {hasSteps && footsteps.length > 1 && (
          <div className="px-6 py-2.5 bg-teal-50/60 border-b border-teal-100 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center space-x-2 font-medium text-slate-700 tabular-nums">
              <span>Đang xem:</span>
              <span className="font-mono font-bold text-slate-900">
                {currentStep?.footSide === 'left'
                  ? 'Chân Trái'
                  : currentStep?.footSide === 'right'
                  ? 'Chân Phải'
                  : 'Bước chân'}{' '}
                ({selectedStepIndex + 1} / {footsteps.length})
              </span>
            </div>
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                aria-label="Bước chân trước"
                disabled={selectedStepIndex === 0}
                onClick={() => setSelectedStepIndex((prev) => Math.max(0, prev - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Bước chân tiếp theo"
                disabled={selectedStepIndex === footsteps.length - 1}
                onClick={() => setSelectedStepIndex((prev) => Math.min(footsteps.length - 1, prev + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Modal Main Content */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: 2D Foot Insole Visualizer */}
          <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-gradient-to-b from-teal-50/40 to-slate-50 rounded-2xl border border-teal-100">
            <div className="text-xs font-extrabold text-slate-800 mb-1">
              Sơ Đồ Áp Lực {currentStep?.footSide === 'left' ? 'Bàn Chân Trái' : 'Bàn Chân Phải'}
            </div>
            <p className="text-[11px] text-slate-500 mb-2 text-center">
              Chạm vào từng điểm màu để xem chỉ số chi tiết
            </p>

            <div className="relative w-52 h-84 flex items-center justify-center">
              <ThermalFootMap
                pressures={pressures}
                footSide={currentStep?.footSide === 'left' ? 'left' : 'right'}
                interactive
                activeSensorId={activeSensorId}
                onSelectSensor={setSelectedSensor}
                onHoverSensor={setHoveredSensor}
                className="w-full h-full"
                ariaLabel="Bản đồ nhiệt 6 cảm biến áp lực lòng bàn chân"
              />
            </div>

            {/* Active Sensor Callout Box */}
            <div className="w-full mt-3 p-3 bg-white rounded-xl border border-slate-200 text-xs flex items-center justify-between shadow-2xs">
              <div>
                <div className="font-bold text-slate-900">{activeSensorMeta.label}</div>
                <div className="text-[11px] text-slate-500">{activeSensorMeta.role}</div>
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
          </div>

          {/* Right: Analysis */}
          <div className="md:col-span-7 space-y-4">
            <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-200">
              <div>
                <span className="text-xs font-bold text-teal-900 block">
                  Kết Quả Đánh Giá Vòm Bàn Chân
                </span>
                <div className="flex items-baseline flex-wrap gap-2 mt-1">
                  <span className="text-2xl font-extrabold font-mono text-slate-900 tabular-nums">{archIndex}</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${archDiagnosis.badgeColor}`}>
                    {archDiagnosis.text}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {archDiagnosis.description}
              </p>
            </div>

            <div>
              <div className="text-xs font-extrabold text-slate-900 mb-2 flex items-center justify-between">
                <span>Chi Tiết Áp Lực Tại 6 Vùng Bàn Chân</span>
                <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                  Tổng lực: <span className="font-mono font-bold text-teal-700">{Math.round(totalPressure)} kPa</span>
                </span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold">
                      <th scope="col" className="py-2.5 px-3">Vùng Bàn Chân</th>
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
                            isActive ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <div className="flex items-center">
                              <span
                                className="w-2.5 h-2.5 rounded-full mr-2 shrink-0"
                                style={{ backgroundColor: color.fill }}
                                aria-hidden="true"
                              />
                              <div>
                                <div className="font-bold text-slate-900">{s.label}</div>
                                <div className="text-[10px] text-slate-500">{s.role}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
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
                                style={{ width: `${barWidth}%`, backgroundColor: color.fill }}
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

            <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-2xl text-xs text-slate-800 leading-relaxed">
              <span className="font-bold text-emerald-900">Đề xuất cấu hình lót giày:</span>{' '}
              {aiVal > 0.26
                ? 'Lót giày TPU Shore 92A kết hợp đệm nâng vòm trong 18.5mm giúp nâng đỡ vòm bàn chân và giảm mỏi.'
                : aiVal < 0.18
                ? 'Đệm giảm chấn gót chân và đệm bàn chân trước êm ái EVA Shore 40A.'
                : 'Dáng bàn chân cân bằng, phù hợp với mẫu lót giày hỗ trợ vận động tiêu chuẩn.'}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition cursor-pointer min-h-[38px]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
