import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import { verificationStore } from '../../api/verificationStore';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  Cpu,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Activity,
  Footprints,
  Lock,
  Sparkles,
  Eye,
  Radio,
} from 'lucide-react';

const INLINE_SENSOR_POINTS = [
  { id: 'p1', label: 'P1 (Ức chân)', cx: 98, cy: 76, r: 20 },
  { id: 'p2', label: 'P2 (Đốt bàn I)', cx: 66, cy: 134, r: 18 },
  { id: 'p3', label: 'P3 (Đốt bàn V)', cx: 134, cy: 142, r: 18 },
  { id: 'p4', label: 'P4 (Vòm trong)', cx: 68, cy: 212, r: 18 },
  { id: 'p5', label: 'P5 (Vòm ngoài)', cx: 132, cy: 212, r: 18 },
  { id: 'p0', label: 'P0 (Gót chân)', cx: 100, cy: 298, r: 23 },
];

const getKpaColor = (kPa) => {
  if (kPa >= 220) return { fill: '#EF4444', stroke: '#FCA5A5' };
  if (kPa >= 140) return { fill: '#F59E0B', stroke: '#FCD34D' };
  if (kPa >= 75) return { fill: '#22C55E', stroke: '#86EFAC' };
  return { fill: '#38BDF8', stroke: '#7DD3FC' };
};

export const MyProfile = () => {
  const { user } = useAuth();
  const customerId = user?.customerId || 'CUST-8801';

  const [customerData, setCustomerData] = useState(null);
  const [mySensor, setMySensor] = useState(() =>
    verificationStore.getSensorByCustomerId(customerId)
  );
  const [myTickets, setMyTickets] = useState(() =>
    verificationStore.getTicketsByCustomer(customerId)
  );

  // One-Time Measurement Verification Form State
  const [inputSensorCode, setInputSensorCode] = useState(
    () => verificationStore.getSensorByCustomerId(customerId)?.sensorCode || 'SN-INS-2026-8801'
  );
  const [inputTicketCode, setInputTicketCode] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState(null); // { type: 'error'|'consumed'|'success', message, ticket }

  // Live Measurement Simulation State (2-Phase Commit: RESERVED -> CONSUMED)
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [measureProgress, setMeasureProgress] = useState(0);
  const [activeResultTicket, setActiveResultTicket] = useState(null);

  // 2D Heatmap Modal State
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const refreshMyVerificationData = useCallback(() => {
    const sensor = verificationStore.getSensorByCustomerId(customerId);
    const tickets = verificationStore.getTicketsByCustomer(customerId);
    setMySensor(sensor);
    setMyTickets(tickets);
    if (sensor?.sensorCode) {
      setInputSensorCode((prev) => prev || sensor.sensorCode);
    }
    const latestConsumed = tickets.find((t) => t.status === 'CONSUMED' && t.resultSummary);
    if (latestConsumed) {
      setActiveResultTicket((prev) => prev || latestConsumed);
    }
  }, [customerId]);

  useEffect(() => {
    let mounted = true;
    customerApi
      .getCustomerById(customerId)
      .then((data) => {
        if (mounted && data) {
          setCustomerData(data);
        }
      })
      .catch(() => {
        // Fallback to local profile
      });
    refreshMyVerificationData();
    return () => {
      mounted = false;
    };
  }, [customerId, refreshMyVerificationData]);

  const profile = {
    id: customerData?.id || customerId,
    fullName:
      customerData?.fullName ||
      user?.displayName?.replace('Khách hàng: ', '')?.replace('Bệnh nhân: ', '') ||
      'Lê Hoàng Nam',
    shoeSizeEu: customerData?.shoeSizeEu || mySensor?.shoeSizeEu || 42.0,
    weightKg: customerData?.weightKg || 74.0,
    heightCm: customerData?.heightCm || 175.0,
  };

  const availableTickets = myTickets.filter((t) => t.status === 'ISSUED');
  const consumedTickets = myTickets.filter((t) => t.status === 'CONSUMED');

  const handleStartVerifyAndMeasure = async (e) => {
    e.preventDefault();
    setVerifyFeedback(null);

    const check = verificationStore.verifyAndReserveTicket(inputSensorCode, inputTicketCode);
    if (!check.valid) {
      if (check.alreadyConsumed) {
        setVerifyFeedback({
          type: 'consumed',
          message: check.message,
          ticket: check.ticket,
        });
      } else {
        setVerifyFeedback({
          type: 'error',
          message: check.message,
        });
      }
      return;
    }

    // Valid unused ticket + valid sensor! Start 50Hz FSR acquisition
    setIsMeasuring(true);
    setMeasureProgress(15);

    const step1 = setTimeout(() => setMeasureProgress(45), 600);
    const step2 = setTimeout(() => setMeasureProgress(80), 1200);

    setTimeout(async () => {
      clearTimeout(step1);
      clearTimeout(step2);
      setMeasureProgress(100);

      const newSessionId = `SESS-${Date.now().toString().slice(-6)}`;
      try {
        await sessionApi.createSession({
          id: newSessionId,
          customerId: profile.id,
          deviceMac: check.sensor.deviceMac,
          activityType: 'walking',
          status: 'COMPLETED',
          notes: `Đo bằng mã 1 lần ${check.ticket.code} trên cảm biến ${check.sensor.sensorCode}`,
        });
      } catch {
        // Offline graceful completion
      }

      const consumedTicket = verificationStore.consumeTicketWithResult(
        check.ticket.code,
        newSessionId
      );

      setIsMeasuring(false);
      setMeasureProgress(0);
      setInputTicketCode('');
      refreshMyVerificationData();

      if (consumedTicket) {
        setActiveResultTicket(consumedTicket);
        setVerifyFeedback({
          type: 'success',
          message: `Đo hoàn tất! Mã "${consumedTicket.code}" đã được khóa (1/1 lượt) và thông số bàn chân mới đã được trích xuất.`,
          ticket: consumedTicket,
        });
      }
    }, 1800);
  };

  const handleOpenHeatmapForTicket = (ticket) => {
    const p = ticket?.resultSummary?.pressures;
    setActiveHeatmapSession({
      id: `${ticket?.sessionId || 'SESS-2026'} • Mã: ${ticket?.code || ''}`,
    });
    if (p) {
      setActiveFootsteps([
        {
          durationMs: 630,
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

  const currentResult = activeResultTicket?.resultSummary || {
    archIndex: 0.28,
    archType: 'Bàn chân bẹt độ II (Flatfoot)',
    archSupportMm: 18.5,
    tpuHardness: 'TPU Shore 92A',
    heelCup: 'PORON® 4mm',
    peakKpa: 280,
    steps: 42,
    pressures: { p0: 280, p1: 240, p2: 210, p3: 160, p4: 98, p5: 72 },
  };

  const livePressures = currentResult.pressures || {
    p0: 280,
    p1: 240,
    p2: 210,
    p3: 160,
    p4: 98,
    p5: 72,
  };

  return (
    <div className="space-y-5">
      {/* BENTO ROW 1: CUSTOMER IDENTITY & BOUND SENSOR TELEMETRY STRIP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Customer & Hardware Ownership Tile */}
        <div className="lg:col-span-8 glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border border-white/10">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 bg-[#22C55E]/15 border border-[#22C55E]/30 rounded-full text-[#22C55E] text-xs font-mono font-bold">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>TRẠM ĐO CẢM BIẾN & XÁC THỰC MÃ 1 LẦN</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] font-mono">
              {profile.fullName}
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Mã người mua: <span className="font-mono text-[#F8FAFC] font-bold">{profile.id}</span> • Cỡ lót cảm biến:{' '}
              <span className="font-mono text-[#22C55E] font-bold">EU {profile.shoeSizeEu}</span> • Thể trạng:{' '}
              <span className="font-mono text-[#F8FAFC]">{profile.heightCm}cm / {profile.weightKg}kg</span>
            </p>
          </div>

          <div className="px-4 py-3.5 rounded-2xl bg-[#0F172A] border border-[#38BDF8]/40 shrink-0">
            <div className="flex items-center space-x-1.5 text-[10px] font-mono uppercase text-[#38BDF8] font-bold">
              <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
              <span>MÃ CẢM BIẾN SỞ HỮU (SENSOR ID)</span>
            </div>
            <div className="text-base font-mono font-bold text-[#F8FAFC] mt-1 tracking-wide">
              {mySensor?.sensorCode || 'SN-INS-2026-8801'}
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8] mt-0.5">
              BLE MAC: {mySensor?.deviceMac || 'E4:65:B8:1A:2B:3C'}
            </div>
          </div>
        </div>

        {/* Right 4 Cols: One-Time Ticket Balance Bento Tile */}
        <div className="lg:col-span-4 glass-card rounded-3xl p-6 flex flex-col justify-between border border-[#22C55E]/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] font-bold">
              HẠN MỨC MÃ ĐO 1 LẦN
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 font-mono text-[11px] font-bold">
              1 MÃ = 1 LƯỢT ĐO
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 my-3">
            <div className="p-3 rounded-2xl bg-[#0F172A]/90 border border-[#22C55E]/30">
              <span className="text-[11px] text-[#94A3B8] block">Chưa Sử Dụng</span>
              <span className="text-2xl font-mono font-bold text-[#22C55E] tabular-nums">
                {availableTickets.length} <span className="text-xs font-sans font-normal">mã</span>
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-[#0F172A]/90 border border-white/10">
              <span className="text-[11px] text-[#94A3B8] block">Đã Đo (Khóa)</span>
              <span className="text-2xl font-mono font-bold text-[#38BDF8] tabular-nums">
                {consumedTickets.length} <span className="text-xs font-sans font-normal">lượt</span>
              </span>
            </div>
          </div>

          <div className="text-[11px] text-[#94A3B8] flex items-center space-x-1.5">
            <Lock className="w-3.5 h-3.5 text-[#22C55E] shrink-0" aria-hidden="true" />
            <span>Mỗi mã tự động khóa sau khi hoàn tất phiên đo</span>
          </div>
        </div>
      </div>

      {/* BENTO ROW 2: VERIFICATION TERMINAL (LEFT 7 COLS) + LIVE 2D INSOLE TELEMETRY (RIGHT 5 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 7 Cols: One-Time Code Verification & Sensor Measurement Station */}
        <div className="lg:col-span-7 glass-card rounded-3xl overflow-hidden flex flex-col justify-between border border-white/15">
          <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] flex items-center justify-center">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F8FAFC] font-mono">
                  Xác Thực Mã 1 Lần & Kích Hoạt Cảm Biến
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Nhập Mã Cảm Biến + Mã Lượt Đo 1 Lần được cấp để đo và lấy thông số mới
                </p>
              </div>
            </div>

            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#272F42] text-[#22C55E] border border-[#22C55E]/30 text-[11px] font-mono font-bold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SHA-256 VERIFY</span>
            </span>
          </div>

          <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
            {/* Quick-Select Unused Codes Assigned to This Customer */}
            <div className="p-4 rounded-2xl bg-[#0F172A]/85 border border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-[#F8FAFC] font-mono flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
                  <span>MÃ LƯỢT ĐO CHƯA DÙNG CỦA BẠN ({availableTickets.length} MÃ):</span>
                </span>
                <span className="text-[11px] text-[#94A3B8]">
                  Nhấn vào mã để điền nhanh vào ô xác thực
                </span>
              </div>

              {availableTickets.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FDE68A] text-xs">
                  Bạn đã sử dụng hết các mã lượt đo hiện có. Vui lòng liên hệ người bán để mua thêm lượt đo mới.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {availableTickets.map((t) => {
                    const isPicked = inputTicketCode === t.code;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setInputSensorCode(t.sensorCode);
                          setInputTicketCode(t.code);
                          setVerifyFeedback(null);
                        }}
                        className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold border transition cursor-pointer flex items-center space-x-2 ${
                          isPicked
                            ? 'bg-[#22C55E] text-[#0F172A] border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.35)]'
                            : 'bg-[#1B2336] hover:bg-[#272F42] text-[#F8FAFC] border-white/15'
                        }`}
                      >
                        <span>{t.code}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                            isPicked
                              ? 'bg-[#0F172A]/20 text-[#0F172A]'
                              : 'bg-[#22C55E]/15 text-[#22C55E]'
                          }`}
                        >
                          1 LƯỢT
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Verification & Start Measurement Form */}
            <form onSubmit={handleStartVerifyAndMeasure} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="verify-sensor-code"
                    className="block text-xs font-bold text-[#F8FAFC] mb-1.5 font-mono"
                  >
                    1. Mã Thiết Bị Cảm Biến (Sensor ID)
                  </label>
                  <input
                    id="verify-sensor-code"
                    type="text"
                    value={inputSensorCode}
                    onChange={(e) => setInputSensorCode(e.target.value.toUpperCase())}
                    placeholder="VD: SN-INS-2026-8801"
                    required
                    className="w-full px-3.5 py-3 text-sm font-mono font-bold border border-[#475569] rounded-xl bg-[#0F172A] text-[#38BDF8] focus:outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="verify-ticket-code"
                    className="block text-xs font-bold text-[#F8FAFC] mb-1.5 font-mono"
                  >
                    2. Mã Lượt Đo 1 Lần (One-Time Code)
                  </label>
                  <input
                    id="verify-ticket-code"
                    type="text"
                    value={inputTicketCode}
                    onChange={(e) => setInputTicketCode(e.target.value.toUpperCase())}
                    placeholder="MEAS-XXXX-XXXX-XXXX"
                    required
                    className="w-full px-3.5 py-3 text-sm font-mono font-bold tracking-wider border border-[#22C55E]/50 rounded-xl bg-[#0F172A] text-[#22C55E] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isMeasuring}
                className="w-full flex items-center justify-center space-x-2 py-3.5 px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-sm shadow-[0_0_25px_rgba(34,197,94,0.35)] transition cursor-pointer disabled:opacity-60 min-h-[48px]"
              >
                <Activity className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>
                  {isMeasuring
                    ? 'ĐANG ĐO ÁP LỰC CẢM BIẾN 50HZ...'
                    : 'XÁC THỰC MÃ & BẮT ĐẦU ĐO THÔNG SỐ'}
                </span>
              </button>
            </form>

            {/* Live 50Hz FSR Acquisition Progress Bar */}
            {isMeasuring && (
              <div className="p-4 rounded-2xl bg-[#0F172A] text-[#F8FAFC] space-y-2.5 border border-[#22C55E]/40">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-[#22C55E] flex items-center space-x-2">
                    <Activity className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>
                      Đang thu thập 6 điểm FSR (50Hz) từ cảm biến {inputSensorCode}...
                    </span>
                  </span>
                  <span className="font-bold text-[#38BDF8]">{measureProgress}%</span>
                </div>
                <div className="w-full h-2.5 bg-[#1B2336] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#22C55E] to-[#38BDF8] transition-all duration-300"
                    style={{ width: `${measureProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Security Verification Status Feedback */}
            {verifyFeedback && (
              <div
                role="alert"
                className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  verifyFeedback.type === 'success'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#F8FAFC]'
                    : verifyFeedback.type === 'consumed'
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FDE68A]'
                    : 'bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FCA5A5]'
                }`}
              >
                <div className="flex items-start space-x-2.5">
                  {verifyFeedback.type === 'success' ? (
                    <CheckCircle2
                      className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        verifyFeedback.type === 'consumed' ? 'text-[#F59E0B]' : 'text-[#EF4444]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="leading-relaxed font-medium">{verifyFeedback.message}</div>
                </div>

                {verifyFeedback.ticket && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveResultTicket(verifyFeedback.ticket);
                      handleOpenHeatmapForTicket(verifyFeedback.ticket);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#272F42] text-[#22C55E] border border-[#22C55E]/40 font-mono font-bold text-xs shrink-0 transition cursor-pointer"
                  >
                    Mở Bản Đồ 2D
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Interactive 2D 6-Sensor Plantar Insole Telemetry Visualizer */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-6 flex flex-col justify-between border border-white/15">
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8] font-bold block">
                LIVE PLANTAR TELEMETRY (6 FSR)
              </span>
              <h3 className="text-sm font-bold text-[#F8FAFC] font-mono">
                Bản Đồ Áp Lực Lòng Bàn Chân
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                handleOpenHeatmapForTicket(activeResultTicket || consumedTickets[0])
              }
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#272F42] hover:bg-[#334155] text-[#F8FAFC] border border-white/10 text-xs font-mono font-semibold transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
              <span>Phóng To 2D</span>
            </button>
          </div>

          <div className="my-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            {/* SVG Plantar Foot */}
            <div className="sm:col-span-6 flex justify-center">
              <div className="w-40 h-68 p-2 rounded-2xl bg-[#0F172A]/90 border border-white/10 flex items-center justify-center">
                <svg
                  viewBox="0 0 200 360"
                  className="w-full h-full"
                  role="img"
                  aria-label="Sơ đồ 6 cảm biến áp lực lòng bàn chân"
                >
                  <path
                    d="M 100 20 C 130 20, 150 45, 150 85 C 150 120, 145 150, 142 180 C 140 215, 136 250, 130 280 C 125 315, 115 340, 100 340 C 85 340, 75 315, 70 280 C 65 245, 58 210, 60 170 C 62 130, 52 90, 68 45 C 76 25, 90 20, 100 20 Z"
                    fill="#1B2336"
                    stroke="#475569"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M 63 52 Q 102 42 146 62"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  {INLINE_SENSOR_POINTS.map((pt) => {
                    const val = livePressures[pt.id] || 0;
                    const clr = getKpaColor(val);
                    return (
                      <g key={pt.id}>
                        <circle
                          cx={pt.cx}
                          cy={pt.cy}
                          r={pt.r * 1.35}
                          fill={clr.fill}
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={pt.cx}
                          cy={pt.cy}
                          r={pt.r}
                          fill={clr.fill}
                          stroke={clr.stroke}
                          strokeWidth="2"
                        />
                        <text
                          x={pt.cx}
                          y={pt.cy + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill="#0F172A"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* 6-Sensor Readout List */}
            <div className="sm:col-span-6 space-y-2">
              {INLINE_SENSOR_POINTS.map((pt) => {
                const val = livePressures[pt.id] || 0;
                const clr = getKpaColor(val);
                return (
                  <div
                    key={pt.id}
                    className="px-3 py-2 rounded-xl bg-[#0F172A]/85 border border-white/10 flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center space-x-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: clr.fill }}
                        aria-hidden="true"
                      />
                      <span className="text-[#94A3B8]">{pt.label}</span>
                    </div>
                    <span className="font-bold text-[#F8FAFC] tabular-nums">{val} kPa</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
            <span>
              Mã đo đang hiển thị:{' '}
              <strong className="text-[#22C55E]">
                {activeResultTicket?.code || 'MEAS-9F4A-7C2E-1B8D'}
              </strong>
            </span>
            <span>{currentResult.steps} bước</span>
          </div>
        </div>
      </div>

      {/* BENTO ROW 3: 4 EXTRACTED ORTHOTIC INSOLE PARAMETERS */}
      <div className="glass-card rounded-3xl p-6 space-y-4 border border-white/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center space-x-2.5">
            <Footprints className="w-5 h-5 text-[#22C55E]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
                Thông Số Bàn Chân & Cấu Hình Lót Giày Đã Trích Xuất
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Tính toán tự động từ dữ liệu cảm biến {mySensor?.sensorCode || 'SN-INS-2026-8801'}
              </p>
            </div>
          </div>

          <span className="text-xs font-mono px-3 py-1 rounded-lg bg-[#0F172A] text-[#38BDF8] border border-[#38BDF8]/30">
            CAD / 3D ORTHOTIC SPEC READY
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#0F172A]/90 border border-[#22C55E]/35 bento-animate">
            <span className="font-mono text-[11px] uppercase text-[#22C55E] font-bold block mb-1">
              01 // CHỈ SỐ VÒM (ARCH INDEX)
            </span>
            <span className="text-2xl font-bold text-[#F8FAFC] font-mono tabular-nums">
              {currentResult.archIndex}
            </span>
            <span className="block text-xs font-semibold text-[#22C55E] mt-1">
              {currentResult.archType}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0F172A]/90 border border-white/10 bento-animate">
            <span className="font-mono text-[11px] uppercase text-[#38BDF8] font-bold block mb-1">
              02 // ĐỘ CAO VÒM LÓT (SUPPORT)
            </span>
            <span className="text-2xl font-bold text-[#38BDF8] font-mono tabular-nums">
              {currentResult.archSupportMm} mm
            </span>
            <p className="text-[11px] text-[#94A3B8] mt-1">
              Nâng đỡ vòm trong (P4) & cân bằng trục cổ chân
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#0F172A]/90 border border-white/10 bento-animate">
            <span className="font-mono text-[11px] uppercase text-[#94A3B8] font-bold block mb-1">
              03 // ĐỘ CỨNG VẬT LIỆU IN 3D
            </span>
            <span className="text-xl font-bold text-[#F8FAFC] font-mono tabular-nums">
              {currentResult.tpuHardness}
            </span>
            <p className="text-[11px] text-[#94A3B8] mt-1">
              Tối ưu theo tải trọng cơ thể {profile.weightKg} kg
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#0F172A]/90 border border-white/10 bento-animate">
            <span className="font-mono text-[11px] uppercase text-[#94A3B8] font-bold block mb-1">
              04 // ĐỆM GIẢM CHẤN GÓT (HEEL)
            </span>
            <span className="text-xl font-bold text-[#F8FAFC] font-mono tabular-nums">
              {currentResult.heelCup}
            </span>
            <p className="text-[11px] text-[#94A3B8] mt-1">
              Áp lực đỉnh gót P0: {currentResult.peakKpa} kPa ({currentResult.steps} bước)
            </p>
          </div>
        </div>
      </div>

      {/* BENTO ROW 4: CONSUMED ONE-TIME CODES LEDGER */}
      <div className="glass-card rounded-3xl overflow-hidden border border-white/15">
        <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
              Lịch Sử Các Mã Lượt Đo Đã Sử Dụng ({consumedTickets.length} Lượt)
            </h3>
          </div>
          <span className="text-xs text-[#94A3B8] font-mono">
            READ-ONLY ARCHIVE • 1 CODE = 1 MEASUREMENT
          </span>
        </div>

        <div className="divide-y divide-white/10 text-xs">
          {consumedTickets.map((t) => {
            const isSelected = activeResultTicket?.id === t.id;
            return (
              <div
                key={t.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                  isSelected ? 'bg-[#22C55E]/10' : 'hover:bg-[#272F42]/50'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-mono font-bold text-[#F8FAFC] text-sm">
                      {t.code}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#0F172A] text-[#38BDF8] border border-[#38BDF8]/30 font-mono text-[11px] font-bold">
                      {t.sensorCode}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#272F42] text-[#94A3B8] border border-white/10 font-mono text-[11px]">
                      CONSUMED (1/1)
                    </span>
                  </div>
                  <div className="font-semibold text-[#F8FAFC]">
                    {t.resultSummary?.archType} • Độ cao vòm:{' '}
                    <span className="text-[#22C55E] font-mono font-bold">
                      {t.resultSummary?.archSupportMm}mm
                    </span>{' '}
                    • <span className="font-mono text-[#38BDF8]">{t.resultSummary?.tpuHardness}</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] font-mono">
                    Phiên đo: {t.sessionId} • Thời điểm khóa mã:{' '}
                    {t.consumedAt ? new Date(t.consumedAt).toLocaleString('vi-VN') : '--'}
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveResultTicket(t)}
                    className="px-3.5 py-2 rounded-xl border border-white/15 bg-[#0F172A] hover:bg-[#272F42] text-[#F8FAFC] font-mono font-bold text-xs transition cursor-pointer min-h-[38px]"
                  >
                    Nạp Thông Số
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenHeatmapForTicket(t)}
                    className="px-3.5 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-xs transition cursor-pointer min-h-[38px]"
                  >
                    Bản Đồ 2D
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive 2D Foot Pressure Heatmap Modal */}
      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={activeFootsteps}
      />
    </div>
  );
};
