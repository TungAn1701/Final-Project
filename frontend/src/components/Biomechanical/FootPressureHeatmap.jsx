import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Cpu, Layers, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ThermalFootMap } from './ThermalFootMap';
import { PressureCurves } from './PressureCurves';
import {
  ORDERED_SENSORS_1311,
  CAD_SPEC_FIELDS,
  SENSOR_LAYOUT_DISPLAY,
  normalizeCadSpec,
  getArchDiagnosisMeta,
} from '../../constants/sensorLayout1311';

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
  if (kPa < 15) {
    return {
      fill: '#38BDF8',
      stroke: '#0284C7',
      text: '#0369A1',
      level: 'Rất nhẹ',
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    };
  }
  if (kPa < 45) {
    return {
      fill: '#10B981',
      stroke: '#059669',
      text: '#047857',
      level: 'Vừa',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (kPa < 120) {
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
  const [selectedSensor, setSelectedSensor] = useState('p3');

  const hasSteps = footsteps && footsteps.length > 0;

  useEffect(() => {
    setSelectedStepIndex(0);
  }, [isOpen, footsteps?.length]);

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

  const currentStep = hasSteps ? footsteps[Math.min(selectedStepIndex, footsteps.length - 1)] : null;
  const isLeftStep = currentStep?.footSide === 'left';

  const pressures = {
    p0: currentStep ? Number(currentStep.peakPressureP0) || 0 : 0,
    p1: currentStep ? Number(currentStep.peakPressureP1) || 0 : 0,
    p2: currentStep ? Number(currentStep.peakPressureP2) || 0 : 0,
    p3: currentStep ? Number(currentStep.peakPressureP3) || 0 : 0,
    p4: currentStep ? Number(currentStep.peakPressureP4) || 0 : 0,
    p5: currentStep ? Number(currentStep.peakPressureP5) || 0 : 0,
  };

  const totalPressure = Object.values(pressures).reduce((a, b) => a + b, 0);
  const maxPressure = Math.max(...Object.values(pressures), 1);

  // Prefer real Strategy 1-3-1-1 ML outputs from step or session
  const mlAi =
    !isLeftStep
      ? currentStep?.archIndexPredicted ?? session?.archIndexPredicted ?? session?.archIndex ?? null
      : null;
  const mlArchClass =
    !isLeftStep ? currentStep?.archClass ?? session?.archClass ?? null : null;

  // Không có bước chân và cũng không có kết quả ML thì không suy ra chỉ số vòm
  const hasNoData = !currentStep && mlAi == null;
  const displayAi = mlAi != null ? Number(mlAi).toFixed(3) : null;
  const archDiagnosis = getArchDiagnosisMeta(mlArchClass, mlAi);

  const probs =
    !isLeftStep &&
    (currentStep?.probFlatFoot != null || session?.probFlatFoot != null)
      ? {
          high: Number(currentStep?.probHighArch ?? session?.probHighArch ?? 0),
          normal: Number(currentStep?.probNormalArch ?? session?.probNormalArch ?? 0),
          flat: Number(currentStep?.probFlatFoot ?? session?.probFlatFoot ?? 0),
        }
      : null;

  const cadSpec = !isLeftStep
    ? normalizeCadSpec(currentStep?.cadInsoleSpec || session?.cadInsoleSpec)
    : null;
  const hasRealMl = !isLeftStep && (mlAi != null || cadSpec != null);
  const flatScreening = !isLeftStep
    ? currentStep?.flatFootScreening ?? session?.flatFootScreening ?? null
    : null;
  const validConfidence = !isLeftStep ? currentStep?.validConfidence ?? null : null;

  const activeSensorId = hoveredSensor || selectedSensor;
  const activeSensorMeta =
    ORDERED_SENSORS_1311.find((s) => s.id === activeSensorId) || ORDERED_SENSORS_1311[0];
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
      <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-5xl w-full overflow-hidden flex flex-col max-h-[92dvh] text-slate-900">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h3 id="heatmap-modal-title" className="text-base font-extrabold tracking-tight">
                Bản Đồ Áp Lực 1-3-1-1 Tam Giác &amp; Chẩn Đoán ML
              </h3>
              {session?.id && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/20 text-white font-bold">
                  {session.title || session.id}
                </span>
              )}
              {hasRealMl && (
                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-400/25 border border-white/30 text-white font-bold">
                  <Cpu className="w-3 h-3" aria-hidden="true" />
                  <span>ML 3-Stage</span>
                </span>
              )}
            </div>
            <p className="text-xs text-teal-50 mt-0.5">
              {SENSOR_LAYOUT_DISPLAY} • 2× RP-S40-ST + 4× RP-C18.4-ST (đỉnh p3 gần p5)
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

        {/* Step Selector Ribbon */}
        {hasSteps && footsteps.length > 1 && (
          <div className="px-6 py-2.5 bg-teal-50/60 border-b border-teal-100 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center space-x-2 font-medium text-slate-700 tabular-nums">
              <span>Đang xem:</span>
              <span className="font-mono font-bold text-slate-900">
                {isLeftStep ? 'Chân Trái' : 'Chân Phải (ML 1-3-1-1)'} — Bước {selectedStepIndex + 1} /{' '}
                {footsteps.length}
              </span>
              {validConfidence != null && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold">
                  Stage 1: {Math.round(validConfidence * 100)}% hợp lệ
                </span>
              )}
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
            <div className="text-xs font-extrabold text-slate-800 mb-0.5">
              Sơ Đồ 1-3-1-1 Tam Giác — {isLeftStep ? 'Bàn Chân Trái' : 'Bàn Chân Phải'}
            </div>
            <p className="text-[11px] text-slate-500 mb-2 text-center">
              Hình vuông: RP-S40-ST (p0, p1) • Hình tròn: RP-C18.4-ST (p2–p5)
            </p>

            <div className="relative w-52 h-84 flex items-center justify-center">
              <ThermalFootMap
                pressures={pressures}
                footSide={isLeftStep ? 'left' : 'right'}
                interactive
                activeSensorId={activeSensorId}
                onSelectSensor={setSelectedSensor}
                onHoverSensor={setHoveredSensor}
                className="w-full h-full"
                ariaLabel="Bản đồ nhiệt 6 cảm biến sơ đồ 1-3-1-1 Tam giác"
              />
            </div>

            {/* Active Sensor Callout Box */}
            <div className="w-full mt-3 p-3 bg-white rounded-xl border border-slate-200 text-xs flex items-center justify-between shadow-2xs">
              <div>
                <div className="font-bold text-slate-900">
                  {activeSensorMeta.label}{' '}
                  <span className="font-mono text-[10px] text-teal-700">({activeSensorMeta.id})</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {activeSensorMeta.model} • {activeSensorMeta.padCm}
                </div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <div className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  {activeSensorKpa.toFixed(1)} kPa
                </div>
                <span
                  className={`inline-block text-[10px] px-1.5 py-0.2 rounded border font-semibold ${activeSensorColor.badgeClass}`}
                >
                  {activeSensorColor.level}
                </span>
              </div>
            </div>
          </div>

          {/* Right: ML Diagnosis + 6 Sensor Table + 7 CAD Specs */}
          <div className="md:col-span-7 space-y-4">
            {hasNoData ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700" role="status">
                Lần đo này chưa có dữ liệu bước chân, nên chưa có chỉ số vòm và kết quả phân tích.
              </div>
            ) : isLeftStep ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-bold">Chân trái: chưa có kết quả AI</div>
                  <p className="text-[11px] text-amber-900/90 mt-0.5 leading-relaxed">
                    Bộ mô hình học máy 1-3-1-1 Tam giác hiện chỉ hỗ trợ <strong>Chân Phải (EU 41–43)</strong>.
                    Áp lực đo được của chân trái vẫn được lưu và hiển thị đầy đủ.
                  </p>
                </div>
              </div>
            ) : mlAi == null ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700" role="status">
                Bước chân này chưa có kết quả AI. Các số bên dưới là áp lực đo được.
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-200 space-y-2.5">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <span className="text-xs font-bold text-teal-900 block">
                      Chẩn Đoán Học Máy (Stage 2 • 1-3-1-1)
                    </span>
                    <div className="flex items-baseline flex-wrap gap-2 mt-1">
                      <span className="text-xs font-bold text-slate-600">Chỉ số vòm</span>
                      <span className="text-2xl font-extrabold font-mono text-slate-900 tabular-nums">
                        {displayAi}
                      </span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${archDiagnosis.badgeColor}`}>
                        {archDiagnosis.text}
                      </span>
                    </div>
                  </div>
                  {flatScreening != null && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-xl font-bold border ${
                        flatScreening
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{flatScreening ? 'Dương tính sàng lọc bàn chân bẹt' : 'Âm tính sàng lọc bàn chân bẹt'}</span>
                    </span>
                  )}
                </div>

                {probs && (
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                    {[
                      { label: 'Vòm cao', val: probs.high, color: 'bg-sky-500' },
                      { label: 'Bình thường', val: probs.normal, color: 'bg-emerald-500' },
                      { label: 'Bàn chân bẹt', val: probs.flat, color: 'bg-amber-500' },
                    ].map((item) => (
                      <div key={item.label} className="bg-white/90 rounded-xl p-2 border border-teal-100">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>{item.label}</span>
                          <span className="font-mono font-bold text-slate-900">{Math.round(item.val * 100)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{ width: `${Math.min(100, Math.round(item.val * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed">{archDiagnosis.description}</p>
              </div>
            )}

            {/* 6-channel 1-3-1-1 Sensor Breakdown Table */}
            <div>
              <div className="text-xs font-extrabold text-slate-900 mb-2 flex items-center justify-between">
                <span>Chi Tiết 6 Cảm Biến Sơ Đồ 1-3-1-1 Tam Giác</span>
                <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                  Tổng đỉnh: <span className="font-mono font-bold text-teal-700">{totalPressure.toFixed(1)} kPa</span>
                </span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold">
                      <th scope="col" className="py-2 px-3">Kênh &amp; Vị Trí 1-3-1-1</th>
                      <th scope="col" className="py-2 px-3 text-right">Áp Lực (kPa)</th>
                      <th scope="col" className="py-2 px-3 text-right">Tỷ Trọng (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ORDERED_SENSORS_1311.map((s) => {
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
                          className={`cursor-pointer transition ${isActive ? 'bg-teal-50/70' : 'hover:bg-slate-50'}`}
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center">
                              <span
                                className={`w-2.5 h-2.5 mr-2 shrink-0 ${s.shape === 'square' ? 'rounded-[2px]' : 'rounded-full'}`}
                                style={{ backgroundColor: color.fill }}
                                aria-hidden="true"
                              />
                              <div>
                                <div className="font-bold text-slate-900">
                                  {s.label}{' '}
                                  <span className="font-mono text-[10px] text-teal-700">({s.id})</span>
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {s.model} • {s.role}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                            <div>
                              {kPa.toFixed(1)} <span className="text-[10px] text-slate-500 font-normal">kPa</span>
                            </div>
                            <span
                              className={`inline-block text-[9px] px-1.5 py-0.2 rounded border font-sans font-semibold ${color.badgeClass}`}
                            >
                              {color.level}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums w-24">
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

            {currentStep?.id && session?.id && (
              <PressureCurves sessionId={session.id} footstepId={currentStep.id} activeSensorId={activeSensorId} />
            )}

            {/* Stage 3: 7 CAD Orthotic Insole Design Specifications */}
            {cadSpec && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                    <Layers className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>7 Thông Số CAD In 3D Lót Giày (Stage 3 ML)</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-800 bg-white/80 px-2 py-0.5 rounded-lg border border-emerald-200">
                    Merton Root Protocol
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {CAD_SPEC_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="bg-white rounded-xl p-2.5 border border-emerald-100 shadow-2xs"
                    >
                      <div className="text-[10px] text-slate-500 font-semibold truncate">{field.label}</div>
                      <div className="font-mono font-extrabold text-sm text-slate-900 mt-0.5 tabular-nums">
                        {cadSpec[field.key] != null ? cadSpec[field.key] : '--'}{' '}
                        <span className="text-[10px] font-normal text-slate-500">{field.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
