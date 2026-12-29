import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { sessionApi } from '../../api/sessionApi';
import { paymentApi } from '../../api/paymentApi';
import {
  verificationStore,
  getSensorShortCode,
} from '../../api/verificationStore';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  Search,
  ExternalLink,
  X,
  KeyRound,
  Cpu,
  Plus,
  Activity,
  Scale,
  AlertCircle,
} from 'lucide-react';

const FALLBACK_SESSIONS = [
  {
    id: 'SESS-2026-001',
    customerName: 'Lê Hoàng Nam',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    stepCount: 42,
    status: 'COMPLETED',
    notes: 'Quét chân phải (1-3-1-1) trên cảm biến #8801 (SN-INS-2026-8801)',
    time: '26/10/2026 09:15',
  },
  {
    id: 'SESS-2026-002',
    customerName: 'Lê Hoàng Nam',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:9F:05',
    activityType: 'walking',
    stepCount: 65,
    status: 'COMPLETED',
    notes: 'Quét chân phải (1-3-1-1) trên cảm biến #8905 • Đã xuất thông số lót vòm 18mm',
    time: '28/10/2026 14:30',
  },
];

export const GaitSessions = () => {
  const navigate = useNavigate();
  const [sensors, setSensors] = useState(() => verificationStore.getSensors());
  const [tickets, setTickets] = useState(() => verificationStore.getTickets());
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Admin manual device activation / assignment form
  const [targetCustomerId, setTargetCustomerId] = useState('CUST-8801');
  const [newSerialCode, setNewSerialCode] = useState('');
  const [newDeviceSize, setNewDeviceSize] = useState('M');
  const [assignFeedback, setAssignFeedback] = useState(null);

  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const refreshStore = useCallback(() => {
    setSensors(verificationStore.getSensors());
    setTickets(verificationStore.getTickets());
  }, []);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sessionApi.getAllSessions();
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((item) => ({
          ...item,
          customerName: item.customerId ? `Khách hàng (${item.customerId})` : 'Khách hàng',
          time: item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '--:--',
        }));
        setSessions(mapped);

        // Online-first: merge PostgreSQL ML-analyzed sessions into the main scan results table
        const dbTickets = await Promise.all(
          data.slice(0, 15).map(async (sess) => {
            let steps = [];
            try {
              steps = await sessionApi.getFootsteps(sess.id);
            } catch {
              steps = [];
            }
            return verificationStore.mapBackendSessionToTicket(sess, steps);
          })
        );
        const validDb = dbTickets.filter(Boolean);
        if (validDb.length > 0) {
          const localTickets = verificationStore.getTickets();
          const dbIds = new Set(validDb.map((t) => t.sessionId));
          setTickets([
            ...validDb,
            ...localTickets.filter((t) => !t.sessionId || !dbIds.has(t.sessionId)),
          ]);
        }
      } else {
        setSessions(FALLBACK_SESSIONS);
      }
    } catch {
      setSessions(FALLBACK_SESSIONS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const uniqueCustomers = Array.from(
    new Map(
      sensors.map((s) => [s.customerId, { id: s.customerId, name: s.customerName }])
    ).values()
  );

  const handleActivateForCustomer = async (e) => {
    e.preventDefault();
    setAssignFeedback(null);

    if (!newSerialCode.trim()) {
      setAssignFeedback({
        type: 'error',
        message: 'Vui lòng nhập mã Serial thiết bị (vd: 8810 hoặc SN-INS-2026-8810).',
      });
      return;
    }

    const matchedCustomer = uniqueCustomers.find((c) => c.id === targetCustomerId);
    let backendDevice = null;
    try {
      const res = await paymentApi.activateDeviceBySerial(targetCustomerId, {
        sensorCode: newSerialCode.trim(),
        deviceSize: newDeviceSize,
      });
      backendDevice = res?.device || null;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 409 || status === 403) {
        setAssignFeedback({
          type: 'error',
          message: err?.response?.data?.message || 'Không thể gán mã thiết bị này.',
        });
        return;
      }
      // Offline preview fallback
    }

    const localRes = verificationStore.activateDeviceBySerial({
      customerId: targetCustomerId,
      customerName: matchedCustomer?.name || targetCustomerId,
      rawSerial: backendDevice?.sensorCode || newSerialCode.trim(),
      deviceSize: backendDevice?.deviceSize || newDeviceSize,
    });

    if (!localRes.ok) {
      setAssignFeedback({ type: 'error', message: localRes.message });
      return;
    }

    setNewSerialCode('');
    refreshStore();
    setAssignFeedback({
      type: 'success',
      message: `${localRes.message} Đã gán vào tài khoản ${matchedCustomer?.name || targetCustomerId} (quét không giới hạn).`,
    });
  };

  const handleOpenHeatmap = async (sess) => {
    setActiveHeatmapSession(sess);
    try {
      const steps = await sessionApi.getFootsteps(sess.id);
      setActiveFootsteps(Array.isArray(steps) && steps.length > 0 ? steps : []);
    } catch {
      setActiveFootsteps([]);
    }
    setIsHeatmapOpen(true);
  };

  const handleOpenScanResult = (record) => {
    const summary = record.resultSummary;
    const rightP = summary?.rightPressures || summary?.pressures;
    const leftP = summary?.leftPressures;
    const shortId = getSensorShortCode(record.sensorCode);
    setActiveHeatmapSession({
      id: `${record.sessionId || 'Phiên đo 1-3-1-1'} • Thiết bị #${shortId}`,
      symmetryPct: summary?.symmetryPct ?? null,
      archClass: summary?.archClass ?? null,
      archIndexPredicted: summary?.archIndexPredicted ?? summary?.archIndex ?? null,
      probHighArch: summary?.probHighArch ?? null,
      probNormalArch: summary?.probNormalArch ?? null,
      probFlatFoot: summary?.probFlatFoot ?? null,
      flatFootScreening: summary?.flatFootScreening ?? null,
      cadInsoleSpec: summary?.cadInsoleSpec ?? null,
    });
    const steps = [];
    if (rightP) {
      steps.push({
        durationMs: 640,
        footSide: 'right',
        peakPressureP0: rightP.p0,
        peakPressureP1: rightP.p1,
        peakPressureP2: rightP.p2,
        peakPressureP3: rightP.p3,
        peakPressureP4: rightP.p4,
        peakPressureP5: rightP.p5,
        archClass: summary?.archClass ?? null,
        archIndexPredicted: summary?.archIndexPredicted ?? summary?.archIndex ?? null,
        probHighArch: summary?.probHighArch ?? null,
        probNormalArch: summary?.probNormalArch ?? null,
        probFlatFoot: summary?.probFlatFoot ?? null,
        flatFootScreening: summary?.flatFootScreening ?? null,
        cadInsoleSpec: summary?.cadInsoleSpec ?? null,
      });
    }
    if (leftP) {
      steps.push({
        durationMs: 635,
        footSide: 'left',
        peakPressureP0: leftP.p0,
        peakPressureP1: leftP.p1,
        peakPressureP2: leftP.p2,
        peakPressureP3: leftP.p3,
        peakPressureP4: leftP.p4,
        peakPressureP5: leftP.p5,
      });
    }
    setActiveFootsteps(steps);
    setIsHeatmapOpen(true);
  };

  const completedScans = tickets.filter((t) => t.status === 'CONSUMED');
  const filteredScans = completedScans.filter((t) => {
    const kw = search.toLowerCase();
    return (
      !kw ||
      (t.sensorCode || '').toLowerCase().includes(kw) ||
      (t.customerName || '').toLowerCase().includes(kw) ||
      (t.customerId || '').toLowerCase().includes(kw)
    );
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Giám Sát Phiên Đo &amp; Quản Lý Thiết Bị Cảm Biến
            </h1>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded-full tabular-nums">
              {completedScans.length} Phiên đo • {sensors.length} Thiết bị
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Kích hoạt thiết bị cảm biến bằng mã Serial cho khách hàng và theo dõi chi tiết kết quả quét bàn chân (1-3-1-1)
          </p>
        </div>
      </div>

      {/* ADMIN SERIAL DEVICE ACTIVATION PANEL */}
      <div className="glass-card p-6 rounded-3xl bg-gradient-to-r from-teal-50/70 via-white to-emerald-50/60 border-teal-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-teal-100 pb-3.5">
          <div>
            <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-teal-700">
              <KeyRound className="w-4 h-4 text-teal-600" aria-hidden="true" />
              <span>Kích Hoạt / Cấp Mã Thiết Bị Cảm Biến (Đo Không Giới Hạn)</span>
            </div>
            <h2 className="text-base font-extrabold text-slate-900 mt-0.5">
              Gán Thiết Bị Mới Vào Tài Khoản Khách Hàng
            </h2>
          </div>
        </div>

        <form onSubmit={handleActivateForCustomer} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label htmlFor="assign-customer" className="block text-xs font-bold text-slate-700 mb-1.5">
              Chọn Khách Hàng
            </label>
            <select
              id="assign-customer"
              value={targetCustomerId}
              onChange={(e) => setTargetCustomerId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs sm:text-sm font-semibold focus:outline-none focus:border-teal-600"
            >
              {uniqueCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="assign-serial" className="block text-xs font-bold text-slate-700 mb-1.5">
              Mã Serial Thiết Bị
            </label>
            <input
              id="assign-serial"
              type="text"
              value={newSerialCode}
              onChange={(e) => setNewSerialCode(e.target.value)}
              placeholder="Vd: 8810 hoặc SN-INS-2026-8810"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 font-mono text-xs sm:text-sm uppercase focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="assign-size" className="block text-xs font-bold text-slate-700 mb-1.5">
              Cỡ Cảm Biến
            </label>
            <select
              id="assign-size"
              value={newDeviceSize}
              onChange={(e) => setNewDeviceSize(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs sm:text-sm font-bold focus:outline-none focus:border-teal-600"
            >
              <option value="S">Size S</option>
              <option value="M">Size M</option>
              <option value="L">Size L</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center space-x-1.5 py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer min-h-[42px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Kích Hoạt</span>
            </button>
          </div>
        </form>

        {assignFeedback && (
          <div
            className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${
              assignFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center space-x-2">
              {assignFeedback.type === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
              <span className="font-semibold">{assignFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setAssignFeedback(null)}
              className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer ml-3"
            >
              Đóng
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card bento-animate p-5 rounded-2xl">
          <span className="text-xs font-bold text-slate-500 block">
            Thiết Bị Đang Hoạt Động
          </span>
          <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1 block">
            {sensors.length}{' '}
            <span className="text-xs font-sans font-semibold text-teal-700">thiết bị</span>
          </span>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl">
          <span className="text-xs font-bold text-slate-500 block">
            Chế Độ Sử Dụng Phần Cứng
          </span>
          <span className="text-xl font-extrabold text-emerald-700 mt-1 block">
            Quét không giới hạn
          </span>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl">
          <span className="text-xs font-bold text-slate-500 block">
            Tổng Phiên Đo Đã Lưu
          </span>
          <span className="text-2xl font-extrabold text-sky-700 font-mono tabular-nums mt-1 block">
            {completedScans.length}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">phiên</span>
          </span>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="glass-card p-4 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-96">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm phiên đo theo khách hàng hoặc mã thiết bị"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Tên khách hàng, Mã KH, Mã thiết bị..."
            className="w-full pl-9 pr-8 py-2.5 border border-slate-300 rounded-xl bg-slate-50/70 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <span className="text-slate-500">
          Hiển thị {filteredScans.length} phiên quét đã phân tích
        </span>
      </div>

      {/* COMPLETED SCANS ANALYSIS TABLE */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Lịch Sử Kết Quả Quét &amp; Phân Tích Vòm Bàn Chân
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Khách Hàng</th>
                <th scope="col" className="py-3.5 px-4">Thiết Bị Cảm Biến</th>
                <th scope="col" className="py-3.5 px-4">Thời Gian Đo</th>
                <th scope="col" className="py-3.5 px-4">Kết Quả Phân Tích</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filteredScans.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-500">
                    Không tìm thấy phiên đo phù hợp.
                  </td>
                </tr>
              ) : (
                filteredScans.map((t) => (
                  <tr key={t.id} className="hover:bg-teal-50/40 transition">
                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${t.customerId}`)}
                        className="font-bold text-slate-900 hover:text-teal-700 hover:underline text-left cursor-pointer"
                      >
                        {t.customerName}
                      </button>
                      <span className="block text-[10px] font-mono text-slate-500">
                        {t.customerId}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-mono text-xs font-bold">
                        <Cpu className="w-3 h-3 text-teal-600" aria-hidden="true" />
                        <span>Thiết bị #{getSensorShortCode(t.sensorCode)}</span>
                      </span>
                    </td>

                    <td className="py-4 px-4 font-mono text-slate-600">
                      {t.consumedAt ? new Date(t.consumedAt).toLocaleString('vi-VN') : '--'}
                    </td>

                    <td className="py-4 px-4">
                      {t.resultSummary ? (
                        <div>
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="font-bold text-slate-900">{t.resultSummary.archType}</span>
                            {t.resultSummary.symmetryPct != null && (
                              <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[10px] font-bold">
                                <Scale className="w-2.5 h-2.5" />
                                <span>{t.resultSummary.symmetryPct}%</span>
                              </span>
                            )}
                          </div>
                          <span className="block text-[11px] font-mono text-teal-700 mt-0.5">
                            AI: {t.resultSummary.archIndex} • Vòm {t.resultSummary.archSupportMm}mm •{' '}
                            {t.resultSummary.tpuHardness}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Đang xử lý</span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenScanResult(t)}
                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs transition cursor-pointer inline-flex items-center min-h-[36px]"
                      >
                        Xem Bản Đồ 2D
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SESSIONS TELEMETRY LOG TABLE */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Nhật Ký Phiên Đo Cảm Biến (Backend DB)
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="px-3.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {loading ? 'Đang tải...' : 'Làm Mới'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Mã Phiên</th>
                <th scope="col" className="py-3.5 px-4">Khách Hàng</th>
                <th scope="col" className="py-3.5 px-4">Số Bước Đo</th>
                <th scope="col" className="py-3.5 px-4">Thời Gian</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-teal-50/40 transition">
                  <td className="py-4 px-4 font-mono font-bold text-slate-900">{s.id}</td>
                  <td className="py-4 px-4 font-bold text-slate-900">{s.customerName}</td>
                  <td className="py-4 px-4 font-mono font-bold text-teal-700">
                    {s.stepCount || 0} bước
                  </td>
                  <td className="py-4 px-4 font-mono text-slate-600">{s.time}</td>
                  <td className="py-4 px-4 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenHeatmap(s)}
                      className="px-3.5 py-1.5 text-white bg-teal-600 hover:bg-teal-700 rounded-xl font-bold text-xs transition cursor-pointer min-h-[36px]"
                    >
                      Bản Đồ 2D
                    </button>
                    {s.customerId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${s.customerId}`)}
                        aria-label={`Xem hồ sơ ${s.customerName}`}
                        className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-white border border-slate-200 rounded-xl inline-flex items-center justify-center cursor-pointer min-h-[36px] min-w-[36px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={activeFootsteps}
      />
    </div>
  );
};
