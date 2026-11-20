import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { verificationStore } from '../../api/verificationStore';
import { CustomerModal } from './CustomerModal';
import {
  Search,
  Edit2,
  Trash2,
  Eye,
  AlertCircle,
  X,
  Cpu,
  KeyRound,
  Copy,
  Check,
  Plus,
} from 'lucide-react';

// Sample buyers who purchased the Smart Insole Sensor
const SAMPLE_PATIENTS = [
  {
    id: 'CUST-8801',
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
  },
  {
    id: 'CUST-8802',
    fullName: 'Trần Thị Thu Hà',
    phoneNumber: '0988 765 432',
    email: 'thuha.tran@example.com',
    age: 45,
    gender: 'female',
    shoeSizeEu: 37.5,
    weightKg: 58.0,
    heightCm: 160.0,
    address: 'Q. Đống Đa, Hà Nội',
    medicalNotes: 'Viêm cân gan chân mạn tính (Plantar Fasciitis); Gai gót chân trái.',
    createdAt: '2026-10-25T10:15:00',
  },
  {
    id: 'CUST-8803',
    fullName: 'Nguyễn Văn Minh',
    phoneNumber: '0912 345 890',
    email: 'minh.nguyen@example.com',
    age: 62,
    gender: 'male',
    shoeSizeEu: 41.0,
    weightKg: 78.0,
    heightCm: 168.0,
    address: 'Q. Hải Châu, Đà Nẵng',
    medicalNotes: 'Bàn chân đái tháo đường Type 2; Áp lực gót chân tăng cao.',
    createdAt: '2026-10-26T14:00:00',
  },
  {
    id: 'CUST-8804',
    fullName: 'Phạm Quỳnh Anh',
    phoneNumber: '0977 112 233',
    email: 'quynhanh.p@example.com',
    age: 21,
    gender: 'female',
    shoeSizeEu: 36.5,
    weightKg: 49.0,
    heightCm: 158.0,
    address: 'Q. 1, TP. Hồ Chí Minh',
    medicalNotes: 'Lệch gót ngoài (Overpronation); Mỏi cổ chân khi đứng lâu.',
    createdAt: '2026-10-27T09:45:00',
  },
];

export const CustomerList = () => {
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customers, setCustomers] = useState([]);
  const [sensors, setSensors] = useState(() => verificationStore.getSensors());
  const [tickets, setTickets] = useState(() => verificationStore.getTickets());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [patientToDelete, setPatientToDelete] = useState(null);

  // Banner showing newly generated 1-time code for quick copy
  const [newlyIssuedBanner, setNewlyIssuedBanner] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');

  const refreshVerificationData = useCallback(() => {
    setSensors(verificationStore.getSensors());
    setTickets(verificationStore.getTickets());
  }, []);

  const fetchCustomers = useCallback(async (keyword = '') => {
    setLoading(true);
    try {
      const data = await customerApi.getCustomers(keyword);
      if (Array.isArray(data) && data.length > 0) {
        setCustomers(data);
      } else if (!keyword) {
        setCustomers(SAMPLE_PATIENTS);
      } else {
        setCustomers([]);
      }
    } catch {
      if (keyword) {
        const filtered = SAMPLE_PATIENTS.filter(
          (p) =>
            p.fullName.toLowerCase().includes(keyword.toLowerCase()) ||
            p.phoneNumber.includes(keyword) ||
            (p.email && p.email.toLowerCase().includes(keyword.toLowerCase())) ||
            (p.medicalNotes && p.medicalNotes.toLowerCase().includes(keyword.toLowerCase()))
        );
        setCustomers(filtered);
      } else {
        setCustomers(SAMPLE_PATIENTS);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers(search);
    refreshVerificationData();
  }, [fetchCustomers, search, refreshVerificationData]);

  const handleSaved = (savedCustomer, sensorRecord, issuedTickets = []) => {
    setCustomers((prev) => {
      const index = prev.findIndex((c) => c.id === savedCustomer.id);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = savedCustomer;
        return updated;
      }
      return [savedCustomer, ...prev];
    });
    refreshVerificationData();
    if (issuedTickets.length > 0) {
      setNewlyIssuedBanner({
        customerName: savedCustomer.fullName,
        sensorCode: sensorRecord?.sensorCode,
        ticket: issuedTickets[0],
        count: issuedTickets.length,
      });
    }
  };

  const handleQuickIssueOneTimeCode = (customer, sensorCode) => {
    const created = verificationStore.issueTicket({
      customerId: customer.id,
      customerName: customer.fullName,
      sensorCode,
      quantity: 1,
    });
    refreshVerificationData();
    if (created.length > 0) {
      setNewlyIssuedBanner({
        customerName: customer.fullName,
        sensorCode,
        ticket: created[0],
        count: 1,
      });
    }
  };

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2500);
  };

  const requestDelete = (customer) => {
    if (!isClinician) {
      setDeleteError('Chỉ Quản trị viên (Admin) mới có quyền xóa hồ sơ khách hàng.');
      setTimeout(() => setDeleteError(''), 4000);
      return;
    }
    setPatientToDelete(customer);
  };

  const confirmDelete = async () => {
    if (!patientToDelete) return;
    const { id } = patientToDelete;
    try {
      await customerApi.deleteCustomer(id);
    } catch {
      // Offline fallback
    }
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    setPatientToDelete(null);
  };

  const getSensorForCustomer = (customerId, idx) => {
    const found = sensors.find((s) => s.customerId === customerId);
    if (found) return found;
    return {
      sensorCode: `SN-INS-2026-880${idx + 1}`,
      deviceMac: 'E4:65:B8:1A:2B:3C',
      status: 'ACTIVE',
    };
  };

  const getTicketStatsForCustomer = (customerId) => {
    const custTickets = tickets.filter((t) => t.customerId === customerId);
    const available = custTickets.filter((t) => t.status === 'ISSUED').length;
    const consumed = custTickets.filter((t) => t.status === 'CONSUMED').length;
    const latestUnused = custTickets.find((t) => t.status === 'ISSUED');
    return { available, consumed, latestUnused };
  };

  const totalCustomers = customers.length;
  const totalAvailableTickets = tickets.filter((t) => t.status === 'ISSUED').length;
  const totalConsumedTickets = tickets.filter((t) => t.status === 'CONSUMED').length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] tracking-tight font-mono">
              Quản Lý Người Mua & Thiết Bị Cảm Biến
            </h1>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 rounded-full tabular-nums">
              {totalCustomers} KHÁCH HÀNG
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            Quản lý danh sách người mua cảm biến, mã định danh phần cứng (<span className="font-mono font-semibold text-[#38BDF8]">SN-INS</span>) và cấp mã lượt đo 1 lần (<span className="font-mono font-semibold text-[#22C55E]">MEAS</span>)
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/sessions')}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-[#0F172A] border border-white/15 text-[#F8FAFC] hover:border-[#38BDF8] text-xs font-mono font-bold rounded-xl transition cursor-pointer min-h-[42px]"
          >
            <KeyRound className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            <span>Trung Tâm Cấp Mã 1 Lần</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCustomerToEdit(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] text-xs font-mono font-bold rounded-xl shadow-[0_0_20px_rgba(34,197,94,0.3)] transition cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Thêm Người Mua & Cảm Biến</span>
          </button>
        </div>
      </div>

      {/* Newly Issued One-Time Code Callout Banner */}
      {newlyIssuedBanner && (
        <div
          role="status"
          aria-live="polite"
          className="p-5 rounded-3xl bg-[#1B2336] text-[#F8FAFC] border-2 border-[#22C55E]/60 shadow-[0_0_30px_rgba(34,197,94,0.2)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#22C55E] font-bold">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ĐÃ CẤP MÃ LƯỢT ĐO 1 LẦN MỚI (ONE-TIME MEASUREMENT TOKEN)</span>
            </div>
            <div className="text-sm font-bold font-mono">
              Khách hàng: <span className="text-[#38BDF8]">{newlyIssuedBanner.customerName}</span> • Cảm biến:{' '}
              <span className="text-[#22C55E]">{newlyIssuedBanner.sensorCode}</span>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Gửi mã bên dưới cho khách hàng. Mã này chỉ kích hoạt được đúng <strong className="text-[#F8FAFC]">1 lần đo duy nhất</strong>.
            </p>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <div className="px-4 py-2.5 rounded-xl bg-[#0F172A] border border-[#22C55E]/50 font-mono text-sm font-bold tracking-wider text-[#22C55E]">
              {newlyIssuedBanner.ticket.code}
            </div>
            <button
              type="button"
              onClick={() => handleCopyCode(newlyIssuedBanner.ticket.code)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-xs transition cursor-pointer min-h-[42px]"
            >
              {copiedCode === newlyIssuedBanner.ticket.code ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Đã Copy</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Mã</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setNewlyIssuedBanner(null)}
              aria-label="Đóng thông báo mã mới"
              className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Bento KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between border border-white/10">
          <div>
            <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
              01 // CẢM BIẾN ĐÃ BÀN GIAO
            </span>
            <span className="text-2xl font-bold text-[#F8FAFC] font-mono tabular-nums mt-1 block">
              {totalCustomers}{' '}
              <span className="text-xs font-sans font-normal text-[#38BDF8]">thiết bị</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
            <Cpu className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between border border-white/10">
          <div>
            <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
              02 // MÃ ĐO CHƯA DÙNG (ISSUED)
            </span>
            <span className="text-2xl font-bold text-[#22C55E] font-mono tabular-nums mt-1 block">
              {totalAvailableTickets}{' '}
              <span className="text-xs font-sans font-normal text-[#94A3B8]">lượt khả dụng</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E]">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between border border-white/10">
          <div>
            <span className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider block">
              03 // MÃ ĐÃ ĐO & XUẤT THÔNG SỐ
            </span>
            <span className="text-2xl font-bold text-[#38BDF8] font-mono tabular-nums mt-1 block">
              {totalConsumedTickets}{' '}
              <span className="text-xs font-sans font-normal text-[#94A3B8]">lượt hoàn tất</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
            <Check className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="p-3.5 bg-[#EF4444]/15 border border-[#EF4444]/40 rounded-2xl text-[#FCA5A5] text-xs flex items-center"
        >
          <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-[#EF4444]" aria-hidden="true" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="glass-card p-4 rounded-2xl border border-white/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm khách hàng hoặc mã cảm biến"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Tên người mua, SĐT, Mã KH..."
            className="w-full pl-9 pr-8 py-2.5 text-xs border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] placeholder-[#94A3B8]/60 font-mono focus:outline-none focus:border-[#22C55E]"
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

        <div className="text-xs text-[#94A3B8]">
          Nhấn <strong className="text-[#22C55E] font-mono">+ Cấp Mã 1 Lần</strong> tại từng dòng để phát hành nhanh mã đo mới cho người mua.
        </div>
      </div>

      {/* Buyers & Sensors Table */}
      <div className="glass-card rounded-3xl border border-white/15 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A]/80 border-b border-white/10 text-[#94A3B8] font-mono font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-4 px-4">Người Mua Hàng</th>
                <th scope="col" className="py-4 px-4">Mã Cảm Biến Sở Hữu</th>
                <th scope="col" className="py-4 px-4">Mã Lượt Đo 1 Lần</th>
                <th scope="col" className="py-4 px-4">Cỡ Giày & Thể Trạng</th>
                <th scope="col" className="py-4 px-4">Ghi Chú Bàn Chân</th>
                <th scope="col" className="py-4 px-4 text-right">Cấp Mã & Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4"><div className="h-4 w-32 bg-[#272F42] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-36 bg-[#272F42] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-28 bg-[#272F42] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-24 bg-[#272F42] rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-44 bg-[#272F42] rounded" /></td>
                    <td className="py-4 px-4 text-right"><div className="h-8 w-32 bg-[#272F42] rounded ml-auto" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-[#94A3B8]">
                    <p className="font-semibold text-sm text-[#F8FAFC] font-mono">
                      Không tìm thấy khách hàng phù hợp.
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((c, idx) => {
                  const sensor = getSensorForCustomer(c.id, idx);
                  const ticketStats = getTicketStatsForCustomer(c.id);

                  return (
                    <tr key={c.id} className="hover:bg-[#272F42]/60 transition">
                      {/* Buyer Name & Contact */}
                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${c.id}`)}
                          className="font-bold text-[#F8FAFC] hover:text-[#22C55E] text-sm text-left transition cursor-pointer font-mono"
                        >
                          {c.fullName}
                        </button>
                        <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
                          {c.id} • {c.phoneNumber}
                        </div>
                      </td>

                      {/* Bound Sensor Code */}
                      <td className="py-4 px-4">
                        <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#0F172A] text-[#38BDF8] font-mono text-xs font-bold border border-[#38BDF8]/30">
                          <Cpu className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                          <span>{sensor.sensorCode}</span>
                        </div>
                        <div className="text-[10px] font-mono text-[#94A3B8] mt-1">
                          MAC: {sensor.deviceMac}
                        </div>
                      </td>

                      {/* One-Time Measurement Ticket Status */}
                      <td className="py-4 px-4">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border ${
                              ticketStats.available > 0
                                ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30'
                                : 'bg-[#F59E0B]/15 text-[#FDE68A] border-[#F59E0B]/30'
                            }`}
                          >
                            Còn {ticketStats.available} mã
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#0F172A] text-[#94A3B8] border border-white/10">
                            Đã đo: {ticketStats.consumed}
                          </span>
                        </div>
                        {ticketStats.latestUnused && (
                          <div className="mt-1.5 flex items-center space-x-1.5">
                            <span className="font-mono text-[11px] text-[#22C55E] font-bold">
                              {ticketStats.latestUnused.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(ticketStats.latestUnused.code)}
                              aria-label={`Copy mã ${ticketStats.latestUnused.code}`}
                              className="p-0.5 text-[#94A3B8] hover:text-[#22C55E] rounded cursor-pointer"
                              title="Copy mã chưa dùng"
                            >
                              {copiedCode === ticketStats.latestUnused.code ? (
                                <Check className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Anthropometrics */}
                      <td className="py-4 px-4 font-mono tabular-nums">
                        <div className="font-bold text-[#F8FAFC]">Size EU {c.shoeSizeEu}</div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {c.heightCm} cm • {c.weightKg} kg
                        </div>
                      </td>

                      {/* Notes */}
                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-[#94A3B8] text-xs line-clamp-2 leading-relaxed">
                          {c.medicalNotes || 'Chưa có ghi chú'}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleQuickIssueOneTimeCode(c, sensor.sensorCode)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] font-mono font-bold text-[11px] transition cursor-pointer min-h-[36px]"
                            title="Cấp thêm 1 mã lượt đo dùng 1 lần cho khách hàng này"
                          >
                            <KeyRound className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                            <span>+ Cấp Mã 1 Lần</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(`/patients/${c.id}`)}
                            aria-label={`Xem chi tiết ${c.fullName}`}
                            className="p-2 text-[#38BDF8] hover:text-[#F8FAFC] bg-[#0F172A] hover:bg-[#272F42] border border-white/10 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                            title="Xem chi tiết & danh sách mã"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCustomerToEdit(c);
                              setIsModalOpen(true);
                            }}
                            aria-label={`Chỉnh sửa ${c.fullName}`}
                            className="p-2 text-[#94A3B8] hover:text-[#F8FAFC] bg-[#0F172A] hover:bg-[#272F42] border border-white/10 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                            title="Sửa thông tin & Mã cảm biến"
                          >
                            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {isClinician && (
                            <button
                              type="button"
                              onClick={() => requestDelete(c)}
                              aria-label={`Xóa ${c.fullName}`}
                              className="p-2 text-[#EF4444] hover:text-[#FCA5A5] bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                              title="Xóa khách hàng"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {patientToDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/80 backdrop-blur-md flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          aria-describedby="delete-dialog-desc"
        >
          <div className="glass-panel rounded-3xl border border-white/15 max-w-md w-full p-6 text-[#F8FAFC]">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-full bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/40 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="delete-dialog-title" className="text-base font-bold font-mono text-[#F8FAFC]">
                  Xác Nhận Xóa Hồ Sơ Người Mua
                </h3>
                <p id="delete-dialog-desc" className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Bạn có chắc chắn muốn xóa hồ sơ người mua{' '}
                  <strong className="text-[#F8FAFC]">{patientToDelete.fullName}</strong> (Mã:{' '}
                  <span className="font-mono text-[#38BDF8]">{patientToDelete.id}</span>)?
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setPatientToDelete(null)}
                className="px-4 py-2 text-xs font-mono font-semibold text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#272F42] rounded-xl transition cursor-pointer min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-mono font-bold text-[#F8FAFC] bg-[#EF4444] hover:bg-red-600 rounded-xl transition cursor-pointer min-h-[38px]"
              >
                Xác Nhận Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Modal Component */}
      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        customerToEdit={customerToEdit}
        onSaved={handleSaved}
      />
    </div>
  );
};
