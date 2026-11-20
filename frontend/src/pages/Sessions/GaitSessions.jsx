import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { sessionApi } from '../../api/sessionApi';
import { verificationStore } from '../../api/verificationStore';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  Search,
  ExternalLink,
  X,
  KeyRound,
  Cpu,
  Copy,
  Check,
  Plus,
  ShieldCheck,
  Trash2,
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
    notes: 'Xác thực bằng mã MEAS-9F4A-7C2E-1B8D trên cảm biến SN-INS-2026-8801',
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
    notes: 'Xác thực bằng mã MEAS-3K8P-5M2W-9R4T • Đã xuất thông số lót vòm 18mm',
    time: '28/10/2026 14:30',
  },
];

export const GaitSessions = () => {
  const navigate = useNavigate();
  const [sensors, setSensors] = useState(() => verificationStore.getSensors());
  const [tickets, setTickets] = useState(() => verificationStore.getTickets());
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ticketFilter, setTicketFilter] = useState('ALL'); // ALL | ISSUED | CONSUMED
  const [search, setSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // Generator form state
  const [selectedSensorCode, setSelectedSensorCode] = useState(
    () => verificationStore.getSensors()[0]?.sensorCode || 'SN-INS-2026-8801'
  );
  const [issueQuantity, setIssueQuantity] = useState(1);
  const [lastGeneratedCodes, setLastGeneratedCodes] = useState([]);

  // Heatmap state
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
    refreshStore();
  }, [fetchSessions, refreshStore]);

  const handleGenerateTickets = (e) => {
    e.preventDefault();
    const matchedSensor =
      sensors.find((s) => s.sensorCode === selectedSensorCode) || sensors[0];
    const created = verificationStore.issueTicket({
      customerId: matchedSensor?.customerId || 'CUST-8801',
      customerName: matchedSensor?.customerName || 'Lê Hoàng Nam',
      sensorCode: selectedSensorCode,
      quantity: issueQuantity,
    });
    setLastGeneratedCodes(created);
    refreshStore();
  };

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  const handleRevokeTicket = (ticketId) => {
    verificationStore.revokeTicket(ticketId);
    refreshStore();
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

  const handleOpenTicketResult = (ticket) => {
    const p = ticket.resultSummary?.pressures;
    setActiveHeatmapSession({
      id: `${ticket.sessionId || 'SESS'} • ${ticket.code}`,
    });
    if (p) {
      setActiveFootsteps([
        {
          durationMs: 620,
          footSide: 'right',
          peakPressureP0: p.p0,
          peakPressureP1: p.p1,
          peakPressureP2: p.p2,
          peakPressureP3: p.p3,
          peakPressureP4: p.p4,
          peakPressureP5: p.p5,
        },
      ]);
    } else {
      setActiveFootsteps([]);
    }
    setIsHeatmapOpen(true);
  };

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = ticketFilter === 'ALL' || t.status === ticketFilter;
    const kw = search.toLowerCase();
    const matchesSearch =
      !kw ||
      t.code.toLowerCase().includes(kw) ||
      (t.sensorCode || '').toLowerCase().includes(kw) ||
      (t.customerName || '').toLowerCase().includes(kw);
    return matchesStatus && matchesSearch;
  });

  const issuedCount = tickets.filter((t) => t.status === 'ISSUED').length;
  const consumedCount = tickets.filter((t) => t.status === 'CONSUMED').length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] tracking-tight font-mono">
              Trung Tâm Cấp Mã Lượt Đo 1 Lần & Giám Sát Cảm Biến
            </h1>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 rounded-full tabular-nums">
              {tickets.length} MÃ ĐÃ PHÁT HÀNH
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Sinh mã lượt đo bảo mật gắn với Mã Cảm Biến của từng người mua — mỗi mã tự động khóa sau 1 lần đo
          </p>
        </div>
      </div>

      {/* ONE-TIME CODE GENERATOR PANEL (FOR ADMIN / SELLER) */}
      <div className="glass-card p-6 rounded-3xl border border-[#22C55E]/35 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 text-xs font-mono uppercase tracking-wider text-[#22C55E] font-bold">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
              <span>ONE-TIME MEASUREMENT TOKEN GENERATOR (SHA-256)</span>
            </div>
            <h2 className="text-lg font-bold text-[#F8FAFC] font-mono mt-0.5">
              Cấp Mã Lượt Đo Mới Cho Người Mua Cảm Biến
            </h2>
          </div>
          <span className="text-xs text-[#38BDF8] font-mono bg-[#0F172A] px-3 py-1 rounded-lg border border-[#38BDF8]/30">
            Định dạng: MEAS-XXXX-XXXX-XXXX (Chỉ dùng 1 lần)
          </span>
        </div>

        <form onSubmit={handleGenerateTickets} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <label htmlFor="gen-sensor" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1.5">
              Chọn Thiết Bị Cảm Biến & Người Mua Hàng
            </label>
            <select
              id="gen-sensor"
              value={selectedSensorCode}
              onChange={(e) => setSelectedSensorCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F172A] border border-[#475569] text-[#F8FAFC] text-xs sm:text-sm font-mono focus:outline-none focus:border-[#22C55E]"
            >
              {sensors.map((s) => (
                <option key={s.id} value={s.sensorCode}>
                  {s.sensorCode} — {s.customerName} ({s.customerId} • Size EU {s.shoeSizeEu})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="gen-qty" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1.5">
              Số Lượng Mã Cần Cấp
            </label>
            <select
              id="gen-qty"
              value={issueQuantity}
              onChange={(e) => setIssueQuantity(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F172A] border border-[#475569] text-[#F8FAFC] text-xs sm:text-sm font-mono font-bold focus:outline-none focus:border-[#22C55E]"
            >
              <option value={1}>1 Mã lượt đo (Đo 1 lần)</option>
              <option value={3}>Gói 3 Mã lượt đo (Đo 3 lần)</option>
              <option value={5}>Gói 5 Mã lượt đo (Đo 5 lần)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-xs sm:text-sm shadow-[0_0_20px_rgba(34,197,94,0.3)] transition cursor-pointer min-h-[44px]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>Phát Hành Mã Ngay</span>
            </button>
          </div>
        </form>

        {/* Display Newly Generated Codes for Quick Copy */}
        {lastGeneratedCodes.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#22C55E]/50 space-y-2.5">
            <div className="text-xs font-mono font-bold text-[#22C55E] flex items-center justify-between">
              <span>
                Vừa phát hành {lastGeneratedCodes.length} mã lượt đo mới cho cảm biến{' '}
                <strong className="text-[#38BDF8]">{lastGeneratedCodes[0].sensorCode}</strong> ({lastGeneratedCodes[0].customerName}):
              </span>
              <button
                type="button"
                onClick={() => setLastGeneratedCodes([])}
                className="text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                Ẩn
              </button>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {lastGeneratedCodes.map((item) => (
                <div
                  key={item.id}
                  className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#1B2336] border border-[#22C55E]/40"
                >
                  <span className="font-mono text-sm font-bold text-[#22C55E] tracking-wider">
                    {item.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(item.code)}
                    className="px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-xs inline-flex items-center space-x-1 transition cursor-pointer"
                  >
                    {copiedCode === item.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        <span>Đã Copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card bento-animate p-5 rounded-2xl border border-white/10">
          <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
            01 // TỔNG MÃ LƯỢT ĐO ĐÃ CẤP
          </span>
          <span className="text-2xl font-bold text-[#F8FAFC] font-mono tabular-nums mt-1 block">
            {tickets.length}
          </span>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl border border-white/10">
          <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
            02 // MÃ CHƯA SỬ DỤNG (ISSUED)
          </span>
          <span className="text-2xl font-bold text-[#22C55E] font-mono tabular-nums mt-1 block">
            {issuedCount} <span className="text-xs font-sans font-normal text-[#94A3B8]">mã</span>
          </span>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl border border-white/10">
          <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
            03 // MÃ ĐÃ ĐO XONG (CONSUMED)
          </span>
          <span className="text-2xl font-bold text-[#38BDF8] font-mono tabular-nums mt-1 block">
            {consumedCount} <span className="text-xs font-sans font-normal text-[#94A3B8]">mã</span>
          </span>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="glass-card p-4 rounded-2xl border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-96">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm mã lượt đo hoặc mã cảm biến"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Mã MEAS-..., Mã cảm biến SN-INS..., Tên khách..."
            className="w-full pl-9 pr-8 py-2.5 border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] placeholder-[#94A3B8]/60 font-mono focus:outline-none focus:border-[#22C55E]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#F8FAFC] rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center space-x-1.5" role="group" aria-label="Bộ lọc trạng thái mã">
          {[
            { key: 'ALL', label: 'Tất Cả Mã' },
            { key: 'ISSUED', label: 'Chưa Dùng (Khả Dụng)' },
            { key: 'CONSUMED', label: 'Đã Đo (Đã Khóa)' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={ticketFilter === item.key}
              onClick={() => setTicketFilter(item.key)}
              className={`px-3.5 py-2 rounded-xl font-mono font-bold text-xs transition cursor-pointer min-h-[38px] ${
                ticketFilter === item.key
                  ? 'bg-[#22C55E] text-[#0F172A] shadow-[0_0_15px_rgba(34,197,94,0.3)]'
                  : 'text-[#94A3B8] hover:bg-[#272F42] hover:text-[#F8FAFC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ONE-TIME MEASUREMENT TICKETS TABLE */}
      <div className="glass-card rounded-3xl border border-white/15 overflow-hidden">
        <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <KeyRound className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
              Sổ Cái Xác Thực Mã Lượt Đo 1 Lần (Verification Ledger)
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A]/80 border-b border-white/10 text-[#94A3B8] font-mono font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Mã Lượt Đo 1 Lần</th>
                <th scope="col" className="py-3.5 px-4">Mã Cảm Biến (Hardware ID)</th>
                <th scope="col" className="py-3.5 px-4">Người Mua Hàng</th>
                <th scope="col" className="py-3.5 px-4">Trạng Thái</th>
                <th scope="col" className="py-3.5 px-4">Kết Quả Thông Số</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-[#94A3B8] font-mono">
                    Không tìm thấy mã lượt đo phù hợp.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#272F42]/50 transition">
                    <td className="py-4 px-4">
                      <div className="font-mono font-bold text-[#F8FAFC]">{t.code}</div>
                      <div className="text-[10px] font-mono text-[#94A3B8]">{t.codeHash}</div>
                    </td>

                    <td className="py-4 px-4">
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#0F172A] text-[#38BDF8] border border-[#38BDF8]/30 font-mono text-xs font-bold">
                        <Cpu className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                        <span>{t.sensorCode}</span>
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${t.customerId}`)}
                        className="font-bold font-mono text-[#F8FAFC] hover:text-[#22C55E] hover:underline text-left cursor-pointer"
                      >
                        {t.customerName}
                      </button>
                      <span className="block text-[10px] font-mono text-[#94A3B8]">
                        {t.customerId}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      {t.status === 'ISSUED' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                          Chưa dùng (1 lượt)
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#0F172A] text-[#94A3B8] border border-white/10">
                            Đã sử dụng (1/1)
                          </span>
                          {t.consumedAt && (
                            <span className="block text-[10px] font-mono text-[#94A3B8] mt-0.5">
                              {new Date(t.consumedAt).toLocaleString('vi-VN')}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      {t.resultSummary ? (
                        <div>
                          <span className="font-bold text-[#F8FAFC]">{t.resultSummary.archType}</span>
                          <span className="block text-[11px] font-mono text-[#22C55E]">
                            AI: {t.resultSummary.archIndex} • Vòm {t.resultSummary.archSupportMm}mm •{' '}
                            {t.resultSummary.tpuHardness}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#94A3B8] italic">Chưa kích hoạt đo</span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {t.status === 'ISSUED' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(t.code)}
                            className="px-3 py-1.5 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] border border-[#22C55E]/30 font-mono font-bold text-xs inline-flex items-center space-x-1 transition cursor-pointer min-h-[36px]"
                          >
                            {copiedCode === t.code ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
                                <span>Đã Copy</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy Mã</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRevokeTicket(t.id)}
                            aria-label={`Thu hồi mã ${t.code}`}
                            className="p-2 text-[#EF4444] hover:bg-[#EF4444]/15 rounded-xl border border-transparent hover:border-[#EF4444]/30 transition cursor-pointer inline-flex items-center justify-center min-h-[36px] min-w-[36px]"
                            title="Thu hồi mã chưa dùng"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenTicketResult(t)}
                          className="px-3 py-1.5 bg-[#272F42] hover:bg-[#334155] text-[#F8FAFC] border border-white/10 rounded-xl font-mono font-bold text-xs transition cursor-pointer inline-flex items-center min-h-[36px]"
                        >
                          Xem Bản Đồ FSR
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

      {/* SESSIONS TELEMETRY LOG TABLE */}
      <div className="glass-card rounded-3xl border border-white/15 overflow-hidden">
        <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
              Nhật Ký Phiên Đo Cảm Biến (Gait Sessions Log)
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="px-3.5 py-1.5 bg-[#0F172A] border border-white/15 rounded-xl text-xs font-mono font-bold text-[#F8FAFC] hover:bg-[#272F42] cursor-pointer"
          >
            {loading ? 'Đang tải...' : 'Làm Mới'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A]/80 border-b border-white/10 text-[#94A3B8] font-mono font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Mã Phiên</th>
                <th scope="col" className="py-3.5 px-4">Khách Hàng</th>
                <th scope="col" className="py-3.5 px-4">MAC Cảm Biến</th>
                <th scope="col" className="py-3.5 px-4">Số Bước Đo</th>
                <th scope="col" className="py-3.5 px-4">Thời Gian</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-[#272F42]/50 transition">
                  <td className="py-4 px-4 font-mono font-bold text-[#F8FAFC]">{s.id}</td>
                  <td className="py-4 px-4 font-bold text-[#F8FAFC]">{s.customerName}</td>
                  <td className="py-4 px-4 font-mono text-[#38BDF8]">{s.deviceMac}</td>
                  <td className="py-4 px-4 font-mono font-bold text-[#22C55E]">
                    {s.stepCount || 0} bước
                  </td>
                  <td className="py-4 px-4 font-mono text-[#94A3B8]">{s.time}</td>
                  <td className="py-4 px-4 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenHeatmap(s)}
                      className="px-3.5 py-1.5 text-[#0F172A] bg-[#22C55E] hover:bg-[#16A34A] rounded-xl font-mono font-bold text-xs transition cursor-pointer min-h-[36px]"
                    >
                      Bản Đồ FSR
                    </button>
                    {s.customerId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${s.customerId}`)}
                        aria-label={`Xem hồ sơ ${s.customerName}`}
                        className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#272F42] bg-[#0F172A] border border-white/10 rounded-xl inline-flex items-center justify-center cursor-pointer min-h-[36px] min-w-[36px]"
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
