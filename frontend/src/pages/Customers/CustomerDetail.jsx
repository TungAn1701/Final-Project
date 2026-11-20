import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import { verificationStore } from '../../api/verificationStore';
import { CustomerModal } from './CustomerModal';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Cpu,
  KeyRound,
  Copy,
  Check,
  ShieldCheck,
  Plus,
} from 'lucide-react';

const SAMPLE_SESSIONS = [
  {
    id: 'SESS-2026-001',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    stepCount: 42,
    status: 'COMPLETED',
    notes: 'Đo bằng mã 1 lần MEAS-9F4A-7C2E-1B8D; áp lực FSR dồn nhiều về mép trong bàn chân.',
    startTime: '2026-10-26T09:15:00',
    endTime: '2026-10-26T09:22:00',
  },
  {
    id: 'SESS-2026-002',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    stepCount: 65,
    status: 'COMPLETED',
    notes: 'Đo bằng mã 1 lần MEAS-3K8P-5M2W-9R4T sau khi hiệu chỉnh vòm lót.',
    startTime: '2026-10-28T14:30:00',
    endTime: '2026-10-28T14:40:00',
  },
];

export const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customer, setCustomer] = useState(null);
  const [sensor, setSensor] = useState(null);
  const [customerTickets, setCustomerTickets] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  // Heatmap State
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const syncSensorAndTickets = useCallback(
    (custObj) => {
      const targetId = custObj?.id || id;
      const boundSensor = verificationStore.getSensorByCustomerId(targetId);
      setSensor(boundSensor);
      setCustomerTickets(verificationStore.getTicketsByCustomer(targetId));
    },
    [id]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let custData;
      try {
        custData = await customerApi.getCustomerById(id);
      } catch {
        custData = {
          id,
          fullName: 'Lê Hoàng Nam',
          phoneNumber: '0903 124 567',
          email: 'nam.le@example.com',
          age: 28,
          gender: 'male',
          shoeSizeEu: 42.0,
          weightKg: 74.0,
          heightCm: 175.0,
          address: 'Q. Cầu Giấy, Hà Nội',
          medicalNotes: 'Bàn chân bẹt độ II (Flexible Flatfoot); Đau vòm gan chân sau khi chạy bộ.',
          createdAt: '2026-10-24T08:30:00',
        };
      }
      setCustomer(custData);
      syncSensorAndTickets(custData);

      try {
        const sessData = await sessionApi.getCustomerSessions(id);
        if (Array.isArray(sessData) && sessData.length > 0) {
          setSessions(sessData);
        } else {
          setSessions(SAMPLE_SESSIONS);
        }
      } catch {
        setSessions(SAMPLE_SESSIONS);
      }
    } finally {
      setLoading(false);
    }
  }, [id, syncSensorAndTickets]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleIssueNewCode = (qty = 1) => {
    if (!customer) return;
    verificationStore.issueTicket({
      customerId: customer.id,
      customerName: customer.fullName,
      sensorCode: sensor?.sensorCode || 'SN-INS-2026-8801',
      quantity: qty,
    });
    syncSensorAndTickets(customer);
  };

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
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

  const handleOpenTicketHeatmap = (ticket) => {
    const p = ticket.resultSummary?.pressures;
    setActiveHeatmapSession({
      id: `${ticket.sessionId || 'SESS'} (${ticket.code})`,
    });
    if (p) {
      setActiveFootsteps([
        {
          durationMs: 640,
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

  const confirmDeleteCustomer = async () => {
    if (!isClinician) return;
    try {
      await customerApi.deleteCustomer(id);
    } catch {
      // Fallback
    }
    setIsDeleteConfirmOpen(false);
    navigate('/patients');
  };

  if (loading && !customer) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 bg-[#1B2336] rounded-2xl w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-48 bg-[#1B2336] rounded-3xl md:col-span-2" />
          <div className="h-48 bg-[#1B2336] rounded-3xl" />
        </div>
      </div>
    );
  }

  const unusedCount = customerTickets.filter((t) => t.status === 'ISSUED').length;
  const consumedCount = customerTickets.filter((t) => t.status === 'CONSUMED').length;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Action Bar */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-white/10">
        <div className="flex items-center space-x-3.5">
          <Link
            to="/patients"
            aria-label="Quay lại danh sách người mua"
            className="p-2.5 rounded-xl bg-[#0F172A] border border-white/15 hover:border-[#22C55E] text-[#94A3B8] hover:text-[#F8FAFC] transition min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono text-[#22C55E] font-bold uppercase tabular-nums">
                MÃ KHÁCH HÀNG: {customer?.id}
              </span>
              <span className="text-xs text-[#475569]" aria-hidden="true">•</span>
              <span className="text-xs text-[#94A3B8]">Quản Lý Cảm Biến & Mã Lượt Đo</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] leading-tight font-mono mt-0.5">
              {customer?.fullName}
            </h1>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {isClinician && (
            <button
              type="button"
              onClick={() => setIsDeleteConfirmOpen(true)}
              className="inline-flex items-center px-3.5 py-2 bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FCA5A5] text-xs font-mono font-bold rounded-xl hover:bg-[#EF4444]/25 transition cursor-pointer min-h-[40px]"
            >
              Xóa Hồ Sơ
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center px-3.5 py-2 bg-[#0F172A] border border-white/15 text-[#F8FAFC] text-xs font-mono font-bold rounded-xl hover:bg-[#272F42] transition cursor-pointer min-h-[40px]"
          >
            Sửa Hồ Sơ & Mã Cảm Biến
          </button>

          <button
            type="button"
            onClick={() => handleIssueNewCode(1)}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] text-xs font-mono font-bold rounded-xl transition cursor-pointer shadow-[0_0_20px_rgba(34,197,94,0.3)] min-h-[40px]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Cấp Thêm 1 Mã Lượt Đo</span>
          </button>
        </div>
      </div>

      {/* Hardware Sensor Card + Buyer Profile Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bound Sensor Hardware Card */}
        <div className="lg:col-span-4 glass-card p-6 rounded-3xl border border-[#38BDF8]/30 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#38BDF8] font-bold">
                <Cpu className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span>THIẾT BỊ CẢM BIẾN ĐÃ MUA</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                ACTIVE
              </span>
            </div>

            <div className="mt-4 p-4 rounded-2xl bg-[#0F172A] border border-[#38BDF8]/30">
              <div className="text-[10px] font-mono text-[#94A3B8] uppercase">Mã Cảm Biến (Sensor ID)</div>
              <div className="text-lg font-mono font-bold text-[#38BDF8] tracking-wide mt-0.5">
                {sensor?.sensorCode || 'SN-INS-2026-8801'}
              </div>
              <div className="text-[11px] font-mono text-[#94A3B8] mt-1">
                BLE MAC: {sensor?.deviceMac || 'E4:65:B8:1A:2B:3C'}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#0F172A]/80 border border-white/10">
              <span className="text-[10px] text-[#94A3B8] block">Mã Chưa Dùng</span>
              <span className="text-lg font-mono font-bold text-[#22C55E]">{unusedCount} lượt</span>
            </div>
            <div className="p-3 rounded-xl bg-[#0F172A]/80 border border-white/10">
              <span className="text-[10px] text-[#94A3B8] block">Đã Đo Hoàn Tất</span>
              <span className="text-lg font-mono font-bold text-[#38BDF8]">{consumedCount} lượt</span>
            </div>
          </div>
        </div>

        {/* Buyer Info & Foot Anthropometrics */}
        <div className="lg:col-span-8 glass-card p-6 rounded-3xl border border-white/15 space-y-4">
          <div className="flex items-start justify-between border-b border-white/10 pb-3.5">
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
                Thông Tin Người Mua & Nhân Trắc Học Bàn Chân
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Thông số cơ sở kết hợp với cảm biến áp lực để tính toán cấu hình lót giày
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 bg-[#0F172A] rounded-lg text-[#22C55E] font-bold border border-[#22C55E]/30">
              {customer?.gender === 'male' ? 'Nam' : 'Nữ'}, {customer?.age} tuổi
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 bg-[#0F172A]/90 rounded-2xl border border-white/10">
              <span className="text-[11px] font-semibold text-[#94A3B8] block">Cỡ Giày Cảm Biến</span>
              <span className="text-lg font-bold text-[#F8FAFC] font-mono tabular-nums mt-0.5 block">
                EU {customer?.shoeSizeEu}
              </span>
            </div>

            <div className="p-3.5 bg-[#0F172A]/90 rounded-2xl border border-white/10">
              <span className="text-[11px] font-semibold text-[#94A3B8] block">Chiều Cao</span>
              <span className="text-lg font-bold text-[#F8FAFC] font-mono tabular-nums mt-0.5 block">
                {customer?.heightCm} <span className="text-xs font-normal text-[#94A3B8]">cm</span>
              </span>
            </div>

            <div className="p-3.5 bg-[#0F172A]/90 rounded-2xl border border-white/10">
              <span className="text-[11px] font-semibold text-[#94A3B8] block">Cân Nặng</span>
              <span className="text-lg font-bold text-[#F8FAFC] font-mono tabular-nums mt-0.5 block">
                {customer?.weightKg} <span className="text-xs font-normal text-[#94A3B8]">kg</span>
              </span>
            </div>

            <div className="p-3.5 bg-[#22C55E]/10 rounded-2xl border border-[#22C55E]/30">
              <span className="text-[11px] font-semibold text-[#22C55E] block">Bảo Mật Xác Thực</span>
              <span className="text-xs font-mono font-bold text-[#F8FAFC] mt-1 flex items-center space-x-1">
                <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0" aria-hidden="true" />
                <span>1 Mã / 1 Lần</span>
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#94A3B8]">
            <div className="flex items-center space-x-2">
              <Phone className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums text-[#F8FAFC]">{customer?.phoneNumber}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span className="truncate">{customer?.email || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <MapPin className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span className="truncate">{customer?.address || 'Chưa có địa chỉ'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: One-Time Measurement Codes Issued to This Buyer */}
      <div className="glass-card rounded-3xl border border-white/15 overflow-hidden">
        <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
                Danh Sách Mã Lượt Đo 1 Lần Của Khách Hàng ({customerTickets.length} Mã)
              </h3>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Mỗi mã chỉ kích hoạt được đúng 1 lần đo trên cảm biến{' '}
              <span className="font-mono font-bold text-[#38BDF8]">{sensor?.sensorCode}</span>
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => handleIssueNewCode(1)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] text-xs font-mono font-bold rounded-xl transition cursor-pointer min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Cấp +1 Mã Lượt Đo</span>
            </button>
            <button
              type="button"
              onClick={() => handleIssueNewCode(3)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#0F172A] hover:bg-[#272F42] text-[#F8FAFC] border border-white/15 text-xs font-mono font-bold rounded-xl transition cursor-pointer min-h-[38px]"
            >
              <span>Cấp Gói +3 Mã</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A]/80 border-b border-white/10 text-[#94A3B8] font-mono font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Lượt Đo 1 Lần</th>
                <th scope="col" className="py-3.5 px-5">Mã Cảm Biến Gắn Kèm</th>
                <th scope="col" className="py-3.5 px-5">Băm Bảo Mật (SHA-256)</th>
                <th scope="col" className="py-3.5 px-5">Trạng Thái</th>
                <th scope="col" className="py-3.5 px-5">Thông Số Thu Được</th>
                <th scope="col" className="py-3.5 px-5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {customerTickets.map((t) => (
                <tr key={t.id} className="hover:bg-[#272F42]/50 transition">
                  <td className="py-4 px-5 font-mono font-bold text-[#F8FAFC]">
                    {t.code}
                  </td>
                  <td className="py-4 px-5 font-mono text-[#38BDF8] font-semibold">
                    {t.sensorCode}
                  </td>
                  <td className="py-4 px-5 font-mono text-[11px] text-[#94A3B8]">
                    {t.codeHash}
                  </td>
                  <td className="py-4 px-5">
                    {t.status === 'ISSUED' ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                        Chưa dùng (1 lượt)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#0F172A] text-[#94A3B8] border border-white/10">
                        Đã sử dụng (1/1)
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5">
                    {t.resultSummary ? (
                      <div>
                        <span className="font-bold text-[#F8FAFC]">{t.resultSummary.archType}</span>
                        <span className="block text-[11px] text-[#22C55E] font-mono">
                          Vòm {t.resultSummary.archSupportMm}mm • {t.resultSummary.tpuHardness}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#94A3B8] italic">Đang chờ khách hàng đo...</span>
                    )}
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap">
                    {t.status === 'ISSUED' ? (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(t.code)}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] border border-[#22C55E]/30 font-mono font-bold text-xs transition cursor-pointer min-h-[36px]"
                      >
                        {copiedCode === t.code ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
                            <span>Đã Copy Mã</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy Gửi Khách</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenTicketHeatmap(t)}
                        className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#272F42] hover:bg-[#334155] text-[#F8FAFC] border border-white/10 font-mono font-bold text-xs transition cursor-pointer min-h-[36px]"
                      >
                        Xem Bản Đồ FSR
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Gait Analysis Sessions History */}
      <div className="glass-card rounded-3xl border border-white/15 overflow-hidden">
        <div className="px-6 py-4 bg-[#0F172A]/60 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#F8FAFC] font-mono uppercase tracking-wider">
              Lịch Sử Dữ Liệu Cảm Biến FSR 50Hz ({sessions.length} Phiên)
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Các phiên thu thập áp lực bàn chân đã xác thực từ thiết bị của khách hàng
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A]/80 border-b border-white/10 text-[#94A3B8] font-mono font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Phiên Đo</th>
                <th scope="col" className="py-3.5 px-5">Thời Điểm Đo</th>
                <th scope="col" className="py-3.5 px-5">Số Bước Chân</th>
                <th scope="col" className="py-3.5 px-5">Ghi Chú Xác Thực</th>
                <th scope="col" className="py-3.5 px-5 text-right">Bản Đồ 2D</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-[#272F42]/50 transition">
                  <td className="py-4 px-5 font-mono font-bold text-[#F8FAFC]">{s.id}</td>
                  <td className="py-4 px-5 font-mono text-[#94A3B8]">
                    {s.startTime ? new Date(s.startTime).toLocaleString('vi-VN') : '--'}
                  </td>
                  <td className="py-4 px-5 font-mono font-bold text-[#22C55E]">
                    {s.stepCount || 0} bước
                  </td>
                  <td className="py-4 px-5 text-[#94A3B8]">{s.notes || '--'}</td>
                  <td className="py-4 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => handleOpenHeatmap(s)}
                      className="px-3.5 py-1.5 bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] rounded-xl font-mono font-bold text-xs transition cursor-pointer min-h-[36px]"
                    >
                      Xem Bản Đồ FSR
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Customer Confirmation Modal */}
      {isDeleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/80 backdrop-blur-md flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-cust-title"
        >
          <div className="glass-panel rounded-3xl border border-white/15 max-w-md w-full p-6 text-[#F8FAFC]">
            <h3 id="delete-cust-title" className="text-base font-bold font-mono text-[#F8FAFC]">
              Xác Nhận Xóa Hồ Sơ Khách Hàng
            </h3>
            <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
              Bạn có chắc chắn muốn xóa hồ sơ người mua{' '}
              <strong className="text-[#F8FAFC]">{customer?.fullName}</strong>?
            </p>
            <div className="mt-5 flex justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="px-4 py-2 text-xs font-mono font-semibold text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#272F42] rounded-xl cursor-pointer min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteCustomer}
                className="px-4 py-2 text-xs font-mono font-bold text-[#F8FAFC] bg-[#EF4444] hover:bg-red-600 rounded-xl cursor-pointer min-h-[38px]"
              >
                Xác Nhận Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      <CustomerModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        customerToEdit={customer}
        onSaved={(updated) => {
          setCustomer(updated);
          syncSensorAndTickets(updated);
        }}
      />

      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={activeFootsteps}
      />
    </div>
  );
};
