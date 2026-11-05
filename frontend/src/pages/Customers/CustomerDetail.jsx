import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import { CustomerModal } from './CustomerModal';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  X,
} from 'lucide-react';

const SAMPLE_SESSIONS = [
  {
    id: 'SESS-2026-001',
    customerId: 'CUST-8801',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    stepCount: 42,
    status: 'COMPLETED',
    notes: 'Đi bộ tự do 50m trên hành lang lâm sàng; áp lực FSR dồn nhiều về mép trong bàn chân.',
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
    notes: 'Đo sau khi lắp đệm hỗ trợ vòm bàn chân độ 1 (Arch support wedge).',
    startTime: '2026-10-28T14:30:00',
    endTime: '2026-10-28T14:40:00',
  },
];

export const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customer, setCustomer] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  // Heatmap State
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  // New Session Modal State
  const [isNewSessionModalOpen, setIsNewSessionModalOpen] = useState(false);
  const [newSessionForm, setNewSessionForm] = useState({
    deviceMac: 'E4:65:B8:1A:2B:3C',
    activityType: 'walking',
    notes: 'Đo dáng đi lâm sàng định kỳ với lót giày FSR 6 cảm biến',
  });
  const [sessionCreating, setSessionCreating] = useState(false);

  // Fetch patient info and past sessions
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch Customer
      let custData;
      try {
        custData = await customerApi.getCustomerById(id);
      } catch {
        // Fallback demo data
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

      // 2. Fetch Sessions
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
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Escape key for New Session Modal
  useEffect(() => {
    if (!isNewSessionModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !sessionCreating) {
        setIsNewSessionModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isNewSessionModalOpen, sessionCreating]);

  const handleOpenHeatmap = async (sess) => {
    setActiveHeatmapSession(sess);
    try {
      const steps = await sessionApi.getFootsteps(sess.id);
      setActiveFootsteps(Array.isArray(steps) && steps.length > 0 ? steps : []);
    } catch (err) {
      console.warn('Could not fetch footsteps from backend, using snapshot:', err);
      setActiveFootsteps([]);
    }
    setIsHeatmapOpen(true);
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    setSessionCreating(true);
    try {
      const payload = {
        customerId: id,
        deviceMac: newSessionForm.deviceMac,
        activityType: newSessionForm.activityType,
        notes: newSessionForm.notes,
        status: 'RECORDING',
        startTime: new Date().toISOString(),
      };
      let created;
      try {
        created = await sessionApi.createSession(payload);
      } catch {
        created = {
          ...payload,
          id: `SESS-${Date.now().toString().slice(-6)}`,
          stepCount: 0,
        };
      }
      setSessions((prev) => [created, ...prev]);
      setIsNewSessionModalOpen(false);
    } finally {
      setSessionCreating(false);
    }
  };

  const handleCompleteSession = async (sessionId) => {
    try {
      await sessionApi.completeSession(sessionId);
    } catch {
      // Mock update
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status: 'COMPLETED', endTime: new Date().toISOString() } : s))
    );
  };

  const confirmDeleteCustomer = async () => {
    if (!isClinician) return;
    try {
      await customerApi.deleteCustomer(id);
    } catch (err) {
      console.warn('Backend delete fallback:', err);
    }
    setIsDeleteConfirmOpen(false);
    navigate('/patients');
  };

  const calculateBmi = (weight, height) => {
    if (!weight || !height) return { bmi: '--', label: '', color: 'text-slate-600 bg-slate-100' };
    const h = height / 100;
    const val = (weight / (h * h)).toFixed(1);
    const num = parseFloat(val);
    if (num < 18.5) return { bmi: val, label: 'Thiếu cân', color: 'text-sky-800 bg-sky-50 border border-sky-200' };
    if (num <= 24.9) return { bmi: val, label: 'Chuẩn', color: 'text-emerald-800 bg-emerald-50 border border-emerald-200' };
    if (num <= 29.9) return { bmi: val, label: 'Thừa cân', color: 'text-amber-800 bg-amber-50 border border-amber-200' };
    return { bmi: val, label: 'Béo phì', color: 'text-rose-800 bg-rose-50 border border-rose-200' };
  };

  if (loading && !customer) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 bg-slate-200 rounded-xl w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-48 bg-slate-200 rounded-xl md:col-span-2" />
          <div className="h-48 bg-slate-200 rounded-xl" />
        </div>
        <div className="h-64 bg-slate-200 rounded-xl" />
      </div>
    );
  }

  const bmiInfo = calculateBmi(customer?.weightKg, customer?.heightCm);

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-3">
          <Link
            to="/patients"
            aria-label="Quay lại danh sách bệnh nhân"
            className="p-2 rounded-lg hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 transition min-h-[38px] min-w-[38px] flex items-center justify-center"
            title="Quay lại danh sách"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono text-slate-600 font-semibold uppercase tabular-nums">
                Mã bệnh nhân: {customer?.id}
              </span>
              <span className="text-xs text-slate-300" aria-hidden="true">•</span>
              <span className="text-xs text-slate-600">Hồ Sơ Y Tế Bàn Chân</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 leading-tight">
              {customer?.fullName}
            </h2>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Delete Patient (Clinician only - completely hidden for Technician) */}
          {isClinician && (
            <button
              type="button"
              onClick={() => setIsDeleteConfirmOpen(true)}
              className="inline-flex items-center px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg hover:bg-rose-100 transition shadow-2xs min-h-[38px]"
              title="Xóa hồ sơ bệnh nhân (Bác sĩ)"
            >
              Xóa Bệnh Nhân
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition shadow-2xs min-h-[38px]"
          >
            Sửa Hồ Sơ
          </button>

          <button
            type="button"
            onClick={() => setIsNewSessionModalOpen(true)}
            className="inline-flex items-center px-4 py-2 bg-cyan-700 text-white text-xs font-semibold rounded-lg hover:bg-cyan-800 transition shadow-xs min-h-[38px]"
          >
            Bắt Đầu Phiên Đo Mới
          </button>
        </div>
      </div>

      {/* Patient Profile Card (Medical Header) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Vitals & Demographics */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs md:col-span-2 space-y-4">
          <div className="flex items-start justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Chỉ Số Sinh Trắc Học & Bàn Chân
              </h3>
              <p className="text-xs text-slate-600">Dữ liệu tham chiếu thiết kế lót giày chỉnh hình</p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 bg-slate-100 rounded-md text-slate-700 font-medium tabular-nums">
              {customer?.gender === 'male' ? 'Nam' : 'Nữ'}, {customer?.age} tuổi
            </span>
          </div>

          {/* Anthropometric Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
              <span className="text-[11px] font-medium text-slate-600 block">Cỡ Giày EU</span>
              <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
                {customer?.shoeSizeEu}
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
              <span className="text-[11px] font-medium text-slate-600 block">Chiều Cao</span>
              <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
                {customer?.heightCm} <span className="text-xs font-normal text-slate-600">cm</span>
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
              <span className="text-[11px] font-medium text-slate-600 block">Cân Nặng</span>
              <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
                {customer?.weightKg} <span className="text-xs font-normal text-slate-600">kg</span>
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
              <span className="text-[11px] font-medium text-slate-600 block">Chỉ Số BMI</span>
              <div className="flex items-baseline space-x-1.5 mt-0.5">
                <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">{bmiInfo.bmi}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${bmiInfo.color}`}>
                  {bmiInfo.label}
                </span>
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-700">
            <div className="flex items-center space-x-2">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums">{customer?.phoneNumber}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate" title={customer?.email || ''}>
                {customer?.email || 'Chưa cập nhật'}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate" title={customer?.address || ''}>
                {customer?.address || 'Chưa có địa chỉ'}
              </span>
            </div>
          </div>
        </div>

        {/* Diagnosis & Medical Notes */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Chẩn Đoán Lâm Sàng
              </h3>
            </div>
            <div className="bg-amber-50/70 border border-amber-200/90 rounded-xl p-3.5 text-xs text-slate-800 leading-relaxed font-sans">
              {customer?.medicalNotes || 'Chưa có ghi chú bệnh lý từ bác sĩ.'}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
            <span>Ngày mở hồ sơ:</span>
            <span className="font-mono tabular-nums font-medium text-slate-800">
              {customer?.createdAt ? new Date(customer.createdAt).toLocaleDateString('vi-VN') : '26/10/2026'}
            </span>
          </div>
        </div>
      </div>

      {/* Gait Analysis Sessions History Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Lịch Sử Các Phiên Đo Dáng Đi (Gait Sessions)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Danh sách các lần thu thập tín hiệu FSR 50Hz và tính toán phân bố áp lực
            </p>
          </div>
          <span className="text-xs font-mono font-semibold px-2.5 py-1 bg-white border border-slate-200 rounded-md text-slate-700 tabular-nums">
            {sessions.length} Phiên đo
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Phiên Đo</th>
                <th scope="col" className="py-3.5 px-5">Thời Điểm Đo</th>
                <th scope="col" className="py-3.5 px-5">Thiết Bị Cảm Biến</th>
                <th scope="col" className="py-3.5 px-5">Hoạt Động</th>
                <th scope="col" className="py-3.5 px-5">Số Bước (Steps)</th>
                <th scope="col" className="py-3.5 px-5">Trạng Thái</th>
                <th scope="col" className="py-3.5 px-5">Ghi Chú Buổi Đo</th>
                <th scope="col" className="py-3.5 px-5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-500">
                    Chưa có phiên đo nào cho bệnh nhân này. Nhấn &ldquo;Bắt Đầu Phiên Đo Mới&rdquo; để thu thập dữ liệu.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-cyan-50/20 transition">
                    <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 tabular-nums">{s.id}</td>
                    <td className="py-3.5 px-5 text-slate-700 tabular-nums">
                      <div>
                        {s.startTime
                          ? new Date(s.startTime).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '--:--'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.startTime ? new Date(s.startTime).toLocaleDateString('vi-VN') : '--'}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-700 tabular-nums">
                      {s.deviceMac || 'BLE-DEFAULT'}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="capitalize text-slate-800 font-medium">
                        {s.activityType === 'walking'
                          ? 'Đi bộ (Walking)'
                          : s.activityType === 'running'
                          ? 'Chạy (Running)'
                          : s.activityType}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {s.stepCount || 0} bước
                    </td>
                    <td className="py-3.5 px-5">
                      {s.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                          Hoàn thành
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                          Đang ghi nhận...
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 max-w-xs truncate text-xs" title={s.notes || ''}>
                      {s.notes || '--'}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {s.status === 'RECORDING' ? (
                        <button
                          type="button"
                          onClick={() => handleCompleteSession(s.id)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs transition min-h-[34px]"
                        >
                          Kết Thúc Đo
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenHeatmap(s)}
                          className="px-3 py-1.5 bg-cyan-700 hover:bg-cyan-800 text-white rounded-lg font-semibold text-xs transition min-h-[34px]"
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

      {/* Modal: New Gait Session */}
      {isNewSessionModalOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-session-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !sessionCreating) {
              setIsNewSessionModalOpen(false);
            }
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <div>
                <h3 id="new-session-modal-title" className="text-base font-bold text-slate-900">
                  Khởi Tạo Phiên Đo Dáng Đi Mới
                </h3>
                <p className="text-xs text-slate-600">Kết nối thiết bị lót giày thông minh FSR 6 điểm</p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewSessionModalOpen(false)}
                aria-label="Đóng hộp thoại tạo phiên đo"
                className="text-slate-500 hover:text-slate-800 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="space-y-4 text-xs">
              <div>
                <label htmlFor="session-mac" className="block font-semibold text-slate-700 mb-1">
                  Địa Chỉ MAC Thiết Bị Cảm Biến Lót Giày (BLE MAC)
                </label>
                <input
                  id="session-mac"
                  type="text"
                  value={newSessionForm.deviceMac}
                  onChange={(e) =>
                    setNewSessionForm({ ...newSessionForm, deviceMac: e.target.value })
                  }
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
                />
              </div>

              <div>
                <label htmlFor="session-activity" className="block font-semibold text-slate-700 mb-1">
                  Loại Hoạt Động Đo
                </label>
                <select
                  id="session-activity"
                  value={newSessionForm.activityType}
                  onChange={(e) =>
                    setNewSessionForm({ ...newSessionForm, activityType: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
                >
                  <option value="walking">Đi bộ tự nhiên (Walking - 50Hz FSR Stream)</option>
                  <option value="running">Chạy bộ nhẹ (Jogging)</option>
                  <option value="static_standing">Đứng cân bằng tĩnh (Static Balance)</option>
                </select>
              </div>

              <div>
                <label htmlFor="session-notes" className="block font-semibold text-slate-700 mb-1">
                  Ghi Chú Buổi Đo
                </label>
                <textarea
                  id="session-notes"
                  rows="3"
                  value={newSessionForm.notes}
                  onChange={(e) =>
                    setNewSessionForm({ ...newSessionForm, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
                  placeholder="Ghi chú điều kiện thử nghiệm..."
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setIsNewSessionModalOpen(false)}
                  className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold min-h-[38px]"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={sessionCreating}
                  className="px-4 py-2 bg-cyan-700 text-white rounded-lg text-xs font-semibold hover:bg-cyan-800 transition min-h-[38px]"
                >
                  {sessionCreating ? 'Đang Tạo Phiên...' : 'Bắt Đầu Đo (Start Ingest)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Patient Confirmation Modal */}
      {isDeleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-cust-title"
          aria-describedby="delete-cust-desc"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <h3 id="delete-cust-title" className="text-base font-bold text-slate-900">
              Xác Nhận Xóa Hồ Sơ Bệnh Nhân
            </h3>
            <p id="delete-cust-desc" className="text-xs text-slate-600 mt-2 leading-relaxed">
              Bạn có chắc chắn muốn xóa hồ sơ bệnh nhân{' '}
              <strong className="text-slate-900">{customer?.fullName}</strong>? Thao tác này không thể hoàn tác.
            </p>
            <div className="mt-5 flex justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteCustomer}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg min-h-[38px]"
              >
                Xác Nhận Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      <CustomerModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        customerToEdit={customer}
        onSaved={(updated) => setCustomer(updated)}
      />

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
