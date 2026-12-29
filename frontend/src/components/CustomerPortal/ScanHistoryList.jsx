import React from 'react';
import { History } from 'lucide-react';

export const SimulatedBadge = () => (
  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold">
    Mô phỏng
  </span>
);

/** Scans stored on the server; scans is null when they could not be loaded. */
export const ScanHistoryList = ({ scans, selectedId, onSelect, onOpen }) => (
  <div className="glass-card rounded-3xl overflow-hidden">
    <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center space-x-2">
      <History className="w-4 h-4 text-teal-600" aria-hidden="true" />
      <h3 className="text-sm font-extrabold text-slate-900">
        Lịch Sử Các Phiên Quét Của Bạn{scans ? ` (${scans.length} Phiên)` : ''}
      </h3>
    </div>

    <div className="divide-y divide-slate-200/70 text-xs max-h-[640px] overflow-y-auto">
      {!scans?.length ? (
        <div className="p-8 text-center text-slate-500">
          {scans
            ? 'Chưa có phiên đo nào được ghi nhận.'
            : 'Không tải được lịch sử đo từ máy chủ. Vui lòng tải lại trang.'}
        </div>
      ) : (
        scans.map((scan, index) => (
          <div
            key={scan.id}
            className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
              selectedId === scan.id ? 'bg-teal-50/50' : 'hover:bg-slate-50/80'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center flex-wrap gap-2">
                <span className="font-extrabold text-slate-900 text-sm">Phiên đo #{scans.length - index}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-mono text-[11px] font-bold">
                  {scan.deviceName}
                </span>
                {scan.simulated && <SimulatedBadge />}
                <span className="text-[11px] text-slate-500">
                  {scan.measuredAt ? new Date(scan.measuredAt).toLocaleString('vi-VN') : ''}
                </span>
              </div>
              <div className="font-semibold text-slate-800">
                {scan.resultSummary.archType}
                {scan.resultSummary.archSupportMm != null && (
                  <>
                    {' '}
                    • Nâng vòm:{' '}
                    <span className="text-teal-700 font-mono font-bold">{scan.resultSummary.archSupportMm}mm</span>
                  </>
                )}{' '}
                • <span className="font-mono text-slate-600">{scan.resultSummary.steps} bước</span>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelect(scan)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition cursor-pointer min-h-[38px]"
              >
                Xem thông số
              </button>
              <button
                type="button"
                onClick={() => onOpen(scan)}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer min-h-[38px]"
              >
                Bản đồ &amp; đường áp lực
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);
