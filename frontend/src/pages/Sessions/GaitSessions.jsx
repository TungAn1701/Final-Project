import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { sessionApi } from '../../api/sessionApi';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  Search,
  ExternalLink,
  X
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
    notes: 'Đi bộ tự do 50m; độ dốc vòm sập nhẹ',
    time: '26/10/2026 09:15',
  },
  {
    id: 'SESS-2026-002',
    customerName: 'Lê Hoàng Nam',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    stepCount: 65,
    status: 'COMPLETED',
    notes: 'Đo sau khi lắp lót vòm 18mm',
    time: '28/10/2026 14:30',
  },
];

export const GaitSessions = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Heatmap state
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await sessionApi.getAllSessions();
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((item) => ({
          ...item,
          customerName: item.customerId ? `Bệnh nhân (${item.customerId.substring(0, 8)})` : 'Bệnh nhân',
          time: item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '--:--',
        }));
        setSessions(mapped);
      } else {
        setSessions(FALLBACK_SESSIONS);
      }
    } catch (err) {
      console.warn('Backend sessions unavailable, fallback to clinical samples:', err);
      setSessions(FALLBACK_SESSIONS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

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

  const filteredSessions = sessions.filter((s) => {
    const matchesFilter = filter === 'ALL' || s.status === filter;
    const nameStr = s.customerName || '';
    const idStr = s.id || '';
    const macStr = s.deviceMac || '';
    const matchesSearch =
      nameStr.toLowerCase().includes(search.toLowerCase()) ||
      idStr.toLowerCase().includes(search.toLowerCase()) ||
      macStr.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const totalSteps = sessions.reduce((acc, s) => acc + (s.stepCount || 0), 0);
  const completedCount = sessions.filter((s) => s.status === 'COMPLETED').length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Giám Sát & Quản Lý Phiên Đo Dáng Đi
            </h2>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 bg-cyan-50 text-cyan-800 border border-cyan-200 rounded-full tabular-nums">
              {sessions.length} Phiên
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Theo dõi luồng cảm biến FSR 50Hz, phân tích chu kỳ tiếp xúc gót và lực phản hồi bàn chân
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSessions}
          disabled={loading}
          className="inline-flex items-center px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-2xs self-start sm:self-auto min-h-[38px]"
        >
          {loading ? 'Đang tải...' : 'Làm Mới'}
        </button>
      </div>

      {/* Telemetry Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Tổng Phiên Thu Thập
          </span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
            {sessions.length}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Tổng Bước Chân Đã Phân Tích
          </span>
          <span className="text-2xl font-bold text-cyan-700 font-mono tabular-nums mt-0.5 block">
            {totalSteps} <span className="text-xs font-sans font-medium text-slate-500">bước</span>
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Đã Hoàn Tất Chuẩn Hóa
          </span>
          <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-0.5 block">
            {completedCount} / {sessions.length}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm phiên đo dáng đi"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Mã phiên, Bệnh nhân, MAC BLE..."
            className="w-full pl-9 pr-8 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 text-slate-900"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center space-x-1.5 self-stretch sm:self-auto" role="group" aria-label="Bộ lọc trạng thái phiên đo">
          {['ALL', 'RECORDING', 'COMPLETED'].map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className={`px-3 py-1.5 rounded-lg font-medium text-xs transition min-h-[34px] ${
                filter === item
                  ? 'bg-cyan-700 text-white font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item === 'ALL'
                ? 'Tất Cả'
                : item === 'RECORDING'
                ? 'Đang Ghi Nhận'
                : 'Đã Hoàn Thành'}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Mã Phiên</th>
                <th scope="col" className="py-3.5 px-4">Bệnh Nhân</th>
                <th scope="col" className="py-3.5 px-4">Thiết Bị Cảm Biến</th>
                <th scope="col" className="py-3.5 px-4">Hoạt Động</th>
                <th scope="col" className="py-3.5 px-4">Số Bước Đo</th>
                <th scope="col" className="py-3.5 px-4">Thời Gian</th>
                <th scope="col" className="py-3.5 px-4">Trạng Thái</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4"><div className="h-4 w-24 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-32 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-28 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-24 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-16 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-28 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-24 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4 text-right"><div className="h-7 w-28 bg-slate-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-600">
                    <p className="font-medium text-sm text-slate-800">
                      Không tìm thấy phiên đo dáng đi phù hợp.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-cyan-50/30 transition">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 tabular-nums">{s.id}</td>
                    <td className="py-3.5 px-4">
                      {s.customerId ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${s.customerId}`)}
                          className="font-bold text-slate-900 hover:text-cyan-700 hover:underline text-left"
                        >
                          {s.customerName}
                        </button>
                      ) : (
                        <span className="text-slate-700">{s.customerName}</span>
                      )}
                      <span className="text-[10px] text-slate-500 font-mono block tabular-nums">{s.customerId}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700 tabular-nums">
                      {s.deviceMac || 'BLE-DEVICE'}
                    </td>
                    <td className="py-3.5 px-4 capitalize font-medium text-slate-700">
                      {s.activityType === 'walking' ? 'Đi bộ (Walking)' : s.activityType || 'Đi bộ'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {s.stepCount || 0} bước
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono text-[11px] tabular-nums">{s.time}</td>
                    <td className="py-3.5 px-4">
                      {s.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                          Hoàn thành
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse whitespace-nowrap">
                          Đang đo (Live)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenHeatmap(s)}
                        aria-label={`Xem bản đồ áp lực FSR cho phiên ${s.id}`}
                        className="px-3 py-1.5 text-cyan-800 hover:text-cyan-950 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200/80 rounded-lg transition inline-flex items-center font-semibold min-h-[34px]"
                        title="Xem Bản Đồ FSR Heatmap"
                      >
                        <span className="text-[11px]">Bản Đồ FSR</span>
                      </button>

                      {s.customerId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${s.customerId}`)}
                          aria-label={`Xem hồ sơ bệnh nhân ${s.customerName}`}
                          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition inline-flex items-center justify-center min-h-[34px] min-w-[34px]"
                          title="Xem hồ sơ bệnh nhân"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2D Foot Pressure Heatmap Modal */}
      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={activeFootsteps}
      />
    </div>
  );
};
