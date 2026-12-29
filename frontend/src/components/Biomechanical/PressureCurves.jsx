import React, { useEffect, useState } from 'react';
import { sessionApi } from '../../api/sessionApi';
import { ORDERED_SENSORS_1311 } from '../../constants/sensorLayout1311';

const W = 220;
const H = 92;
const PAD = { left: 28, right: 8, top: 8, bottom: 16 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

const niceMax = (value) => [25, 50, 100, 150, 200, 300, 400, 500].find((m) => m >= value) || Math.ceil(value / 100) * 100;

/**
 * The raw 50 Hz signal of one stored footstep: one small chart per sensor, all on the same scale,
 * with a shared crosshair.
 */
export const PressureCurves = ({ sessionId, footstepId, activeSensorId }) => {
  const [loaded, setLoaded] = useState({ id: null, samples: null, failed: false });
  const [hoverIndex, setHoverIndex] = useState(null);

  useEffect(() => {
    let mounted = true;
    setHoverIndex(null);
    sessionApi
      .getFootstepSamples(sessionId, footstepId)
      .then((data) => mounted && setLoaded({ id: footstepId, samples: data.samples, failed: false }))
      // 404: the step was stored before raw samples were kept
      .catch((err) => mounted && setLoaded({ id: footstepId, samples: null, failed: err?.response?.status !== 404 }));
    return () => {
      mounted = false;
    };
  }, [sessionId, footstepId]);

  const samples = loaded.id === footstepId ? loaded.samples : null;
  if (!samples?.t?.length) {
    return (
      <p className="text-xs text-slate-500" role="status">
        {loaded.id !== footstepId
          ? 'Đang tải đường áp lực...'
          : loaded.failed
          ? 'Không tải được đường áp lực của bước này.'
          : 'Bước này không có mẫu gốc nên không vẽ được đường áp lực.'}
      </p>
    );
  }

  const times = samples.t;
  const duration = times[times.length - 1] || 1;
  const yMax = niceMax(Math.max(...ORDERED_SENSORS_1311.flatMap((s) => samples[s.id])));
  const x = (t) => PAD.left + (t / duration) * PLOT_W;
  const y = (v) => PAD.top + PLOT_H - (Math.min(v, yMax) / yMax) * PLOT_H;

  const moveCrosshair = (evt) => {
    const box = evt.currentTarget.getBoundingClientRect();
    const t = ((((evt.clientX - box.left) / box.width) * W - PAD.left) / PLOT_W) * duration;
    setHoverIndex(times.reduce((best, v, i) => (Math.abs(v - t) < Math.abs(times[best] - t) ? i : best), 0));
  };

  return (
    <div>
      <div className="text-xs font-extrabold text-slate-900 mb-2 flex items-center justify-between gap-2">
        <span>Đường Áp Lực Theo Thời Gian (kPa)</span>
        <span className="text-[11px] font-normal text-slate-500 tabular-nums">
          {hoverIndex != null
            ? `Tại ${Math.round(times[hoverIndex])} ms`
            : `${times.length} mẫu trong ${Math.round(duration)} ms`}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {ORDERED_SENSORS_1311.map((sensor) => {
          const values = samples[sensor.id];
          const peak = Math.max(...values);
          const index = hoverIndex ?? values.indexOf(peak);
          const points = values.map((v, i) => `${x(times[i]).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
          return (
            <figure
              key={sensor.id}
              className={`rounded-xl border p-2 bg-white ${
                activeSensorId === sensor.id ? 'border-teal-500' : 'border-slate-200'
              }`}
            >
              <figcaption className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="font-semibold text-slate-700 truncate">{sensor.shortLabel}</span>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">{values[index].toFixed(1)}</span>
              </figcaption>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-auto touch-none"
                role="img"
                aria-label={`Đường áp lực ${sensor.shortLabel}, cao nhất ${peak.toFixed(1)} kPa`}
                onPointerMove={moveCrosshair}
                onPointerLeave={() => setHoverIndex(null)}
              >
                <rect width={W} height={H} fill="transparent" />
                {[0, yMax / 2, yMax].map((tick) => (
                  <g key={tick}>
                    <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="#E2E8F0" />
                    <text x={PAD.left - 4} y={y(tick) + 3} textAnchor="end" fontSize="9" fill="#64748B">
                      {tick}
                    </text>
                  </g>
                ))}
                <text x={PAD.left} y={H - 4} fontSize="9" fill="#64748B">0</text>
                <text x={W - PAD.right} y={H - 4} textAnchor="end" fontSize="9" fill="#64748B">
                  {Math.round(duration)} ms
                </text>
                <polygon
                  points={`${x(0)},${y(0)} ${points} ${x(duration)},${y(0)}`}
                  fill="#0D9488"
                  fillOpacity="0.1"
                />
                <polyline points={points} fill="none" stroke="#0D9488" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {hoverIndex != null && (
                  <line x1={x(times[index])} x2={x(times[index])} y1={PAD.top} y2={y(0)} stroke="#64748B" />
                )}
                <circle cx={x(times[index])} cy={y(values[index])} r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="2" />
              </svg>
            </figure>
          );
        })}
      </div>
      <details className="mt-2 text-[11px] text-slate-600">
        <summary className="cursor-pointer font-semibold">Xem bảng mẫu gốc</summary>
        <div className="mt-1 max-h-48 overflow-auto border border-slate-200 rounded-xl">
          <table className="w-full text-right tabular-nums">
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                <th scope="col" className="px-2 py-1">ms</th>
                {ORDERED_SENSORS_1311.map((s) => (
                  <th key={s.id} scope="col" className="px-2 py-1">{s.id}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {times.map((t, i) => (
                <tr key={t} className="border-t border-slate-100">
                  <td className="px-2 py-0.5">{Math.round(t)}</td>
                  {ORDERED_SENSORS_1311.map((s) => (
                    <td key={s.id} className="px-2 py-0.5">{samples[s.id][i].toFixed(1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};
