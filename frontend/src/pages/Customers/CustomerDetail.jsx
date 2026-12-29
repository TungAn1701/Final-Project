import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import {
  verificationStore,
  getSensorShortCode,
} from '../../api/verificationStore';
import { CustomerModal } from './CustomerModal';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Cpu,
  KeyRound,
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
    notes: 'Quét áp lực trên Thiết bị #8801; áp lực FSR dồn nhiều về mép trong bàn chân.',
    startTime: '2026-10-26T09:15:00',
    endTime: '2026-10-26T09:22:00',
  },
  {
    id: 'SESS-2026-002',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:9F:05',
    activityType: 'walking',
    stepCount: 65,
    status: 'COMPLETED',
    notes: 'Quét áp lực trên Thiết bị #8905 sau khi hiệu chỉnh vòm lót.',
    startTime: '2026-10-28T14:30:00',
    endTime: '2026-10-28T14:40:00',
  },
];

export const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customer, setCustomer] = useState(null);
  const [customerSensors, setCustomerSensors] = useState([]);
  const [customerTickets, setCustomerTickets] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const syncSensorAndTickets = useCallback(
    (custObj) => {
      const targetId = custObj?.id || id;
      const boundSensors = verificationStore.getSensorsByCustomerId(targetId);
      setCustomerSensors(boundSensors);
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
          const dbTickets = await Promise.all(
            sessData.slice(0, 12).map(async (sess) => {
              let steps = [];
              try {
                steps = await sessionApi.getFootsteps(sess.id);
              } catch {
                steps = [];
              }
              return verificationStore.mapBackendSessionToTicket(sess, steps, custData?.fullName);
            })
          );
          const validDb = dbTickets.filter(Boolean);
          if (validDb.length > 0) {
            const localTickets = verificationStore.getTicketsByCustomer(custData?.id || id);
            const dbIds = new Set(validDb.map((t) => t.sessionId));
            setCustomerTickets([
              ...validDb,
              ...localTickets.filter((t) => !t.sessionId || !dbIds.has(t.sessionId)),
            ]);
          }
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

  const handleAssignExtraDevice = () => {
    if (!customer) return;
    verificationStore.addAdditionalSensorForCustomer(customer);
    syncSensorAndTickets(customer);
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
    const summary = ticket.resultSummary;
    const rightP = summary?.rightPressures || summary?.pressures;
    const leftP = summary?.leftPressures;
    const shortId = getSensorShortCode(ticket.sensorCode);
    setActiveHeatmapSession({
      id: `${ticket.sessionId || 'Phiên đo 1-3-1-1'} (Thiết bị #${shortId})`,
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
        durationMs: 645,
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
        <div className="h-14 bg-slate-200 rounded-2xl w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-48 bg-slate-200 rounded-3xl md:col-span-2" />
          <div className="h-48 bg-slate-200 rounded-3xl" />
        </div>
      </div>
    );
  }

  const consumedCount = customerTickets.filter((t) => t.status === 'CONSUMED').length;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Action Bar */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <Link
            to="/patients"
            aria-label="Quay lại danh sách người mua"
            className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-teal-500 text-slate-600 hover:text-teal-800 transition min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono text-teal-700 font-bold uppercase tabular-nums">
                Mã khách hàng: {customer?.id}
              </span>
              <span className="text-xs text-slate-300" aria-hidden="true">•</span>
              <span className="text-xs text-slate-500">Quản Lý Thiết Bị Đã Mua &amp; Lịch Sử Phiên Đo</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
              {customer?.fullName}
            </h1>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {isClinician && (
            <button
              type="button"
              onClick={() => setIsDeleteConfirmOpen(true)}
              className="inline-flex items-center px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl hover:bg-rose-100 transition cursor-pointer min-h-[40px]"
            >
              Xóa Hồ Sơ
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 transition cursor-pointer min-h-[40px]"
          >
            Sửa Hồ Sơ &amp; Thiết Bị
          </button>

          <button
            type="button"
            onClick={handleAssignExtraDevice}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-sm min-h-[40px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>+ Cấp Thêm Thiết Bị</span>
          </button>
        </div>
      </div>

      {/* Hardware Sensor Card(s) + Buyer Profile Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bound Sensor Hardware List Card */}
        <div className="lg:col-span-5 glass-card p-6 rounded-3xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center space-x-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-800">
                <Cpu className="w-4 h-4 text-teal-600" aria-hidden="true" />
                <span>Thiết Bị Đã Cấp ({customerSensors.length})</span>
              </span>
              <button
                type="button"
                onClick={handleAssignExtraDevice}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 cursor-pointer transition"
              >
                + Cấp Thêm Thiết Bị
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {customerSensors.map((s) => {
                const shortId = s.shortCode || getSensorShortCode(s.sensorCode);
                return (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-mono font-extrabold text-slate-900">
                          Thiết bị #{shortId}
                        </span>
                        <span className="text-[11px] font-mono text-teal-700">
                          ({s.sensorCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {s.deviceLabel || 'Cảm biến lót giày'} • EU {s.shoeSizeEu}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-mono text-xs font-bold">
                      #{shortId}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/80 grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <span className="text-[11px] text-emerald-800 font-semibold block">Chế Độ Quét</span>
              <span className="text-base font-extrabold text-emerald-700">
                Không giới hạn
              </span>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200">
              <span className="text-[11px] text-sky-900 font-semibold block">Đã Quét Hoàn Tất</span>
              <span className="text-lg font-mono font-extrabold text-sky-700">
                {consumedCount} phiên
              </span>
            </div>
          </div>
        </div>

        {/* Buyer Info & Foot Anthropometrics */}
        <div className="lg:col-span-7 glass-card p-6 rounded-3xl space-y-4">
          <div className="flex items-start justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Thông Tin Người Mua &amp; Nhân Trắc Học Bàn Chân
              </h2>
              <p className="text-xs text-slate-500">
                Khách hàng có thể tự cập nhật cân nặng, chiều cao, cỡ giày và đo không giới hạn với thiết bị đã kích hoạt
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 bg-teal-50 rounded-lg text-teal-800 font-bold border border-teal-200">
              {customer?.gender === 'male' ? 'Nam' : 'Nữ'}, {customer?.age} tuổi
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-500 block">Cỡ Giày Cảm Biến</span>
              <span className="text-lg font-extrabold text-slate-900 font-mono tabular-nums mt-0.5 block">
                EU {customer?.shoeSizeEu}
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-500 block">Chiều Cao</span>
              <span className="text-lg font-extrabold text-slate-900 font-mono tabular-nums mt-0.5 block">
                {customer?.heightCm} <span className="text-xs font-normal text-slate-500">cm</span>
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-500 block">Cân Nặng</span>
              <span className="text-lg font-extrabold text-slate-900 font-mono tabular-nums mt-0.5 block">
                {customer?.weightKg} <span className="text-xs font-normal text-slate-500">kg</span>
              </span>
            </div>

            <div className="p-3.5 bg-teal-50/70 rounded-2xl border border-teal-200">
              <span className="text-[11px] font-semibold text-teal-800 block">Quyền Sử Dụng</span>
              <span className="text-xs font-bold text-teal-900 mt-1 flex items-center space-x-1">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
                <span>Đo Không Giới Hạn</span>
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
            <div className="flex items-center space-x-2">
              <Phone className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums text-slate-900 font-semibold">{customer?.phoneNumber}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              <span className="truncate">{customer?.email || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              <span className="truncate">{customer?.address || 'Chưa có địa chỉ'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Completed Scans Ledger */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-teal-600" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Lịch Sử Phiên Quét Của Khách Hàng ({consumedCount} Phiên)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Khách hàng có thể đo thoải mái không giới hạn và xem lại bản đồ áp lực bàn chân (1-3-1-1) bất kỳ lúc nào
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Phiên</th>
                <th scope="col" className="py-3.5 px-5">Thiết Bị Đã Quét</th>
                <th scope="col" className="py-3.5 px-5">Trạng Thái</th>
                <th scope="col" className="py-3.5 px-5">Thông Số Thu Được</th>
                <th scope="col" className="py-3.5 px-5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {customerTickets.filter((t) => t.status === 'CONSUMED').map((t) => (
                <tr key={t.id} className="hover:bg-teal-50/40 transition">
                  <td className="py-4 px-5 font-mono text-slate-700 font-bold">
                    {t.id}
                  </td>
                  <td className="py-4 px-5 font-mono text-teal-800 font-semibold">
                    {t.status === 'ISSUED'
                      ? 'Ví chung tài khoản'
                      : `Thiết bị #${getSensorShortCode(t.sensorCode)} (${t.sensorCode})`}
                  </td>
                  <td className="py-4 px-5">
                    {t.status === 'ISSUED' ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Khả dụng trong ví (1 lần)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        Đã quét hoàn tất (1/1)
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5">
                    {t.resultSummary ? (
                      <div>
                        <span className="font-bold text-slate-900">{t.resultSummary.archType}</span>
                        <span className="block text-[11px] text-teal-700 font-mono">
                          Vòm {t.resultSummary.archSupportMm}mm • {t.resultSummary.tpuHardness}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">Chờ khách bấm quét...</span>
                    )}
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap">
                    {t.status === 'CONSUMED' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenTicketHeatmap(t)}
                        className="inline-flex items-center px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer min-h-[36px]"
                      >
                        Xem Bản Đồ 2D
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700">Sẵn sàng quét</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Gait Analysis Sessions History */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Lịch Sử Phiên Đo Cảm Biến ({sessions.length} Phiên)
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Phiên Đo</th>
                <th scope="col" className="py-3.5 px-5">Thời Điểm Đo</th>
                <th scope="col" className="py-3.5 px-5">Số Bước Chân</th>
                <th scope="col" className="py-3.5 px-5">Ghi Chú Thiết Bị</th>
                <th scope="col" className="py-3.5 px-5 text-right">Bản Đồ 2D</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-teal-50/40 transition">
                  <td className="py-4 px-5 font-mono font-bold text-slate-900">{s.id}</td>
                  <td className="py-4 px-5 font-mono text-slate-600">
                    {s.startTime ? new Date(s.startTime).toLocaleString('vi-VN') : '--'}
                  </td>
                  <td className="py-4 px-5 font-mono font-bold text-teal-700">
                    {s.stepCount || 0} bước
                  </td>
                  <td className="py-4 px-5 text-slate-600">{s.notes || '--'}</td>
                  <td className="py-4 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => handleOpenHeatmap(s)}
                      className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs transition cursor-pointer min-h-[36px]"
                    >
                      Xem Bản Đồ 2D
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-cust-title"
        >
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 max-w-md w-full p-6 text-slate-900">
            <h3 id="delete-cust-title" className="text-base font-extrabold text-slate-900">
              Xác Nhận Xóa Hồ Sơ Khách Hàng
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Bạn có chắc chắn muốn xóa hồ sơ người mua{' '}
              <strong className="text-slate-900">{customer?.fullName}</strong>?
            </p>
            <div className="mt-5 flex justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteCustomer}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer min-h-[38px]"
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
