import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import {
  verificationStore,
  getSensorShortCode,
} from '../../api/verificationStore';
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
  Check,
  Plus,
} from 'lucide-react';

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
  const [newlyIssuedBanner, setNewlyIssuedBanner] = useState(null);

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
        count: issuedTickets.length,
      });
    }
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

  const getSensorsForCustomer = (customerId, idx) => {
    const found = sensors.filter((s) => s.customerId === customerId);
    if (found.length > 0) return found;
    return [
      {
        id: `SENS-FALLBACK-${idx}`,
        sensorCode: `SN-INS-2026-880${idx + 1}`,
        shortCode: `880${idx + 1}`,
        deviceMac: 'E4:65:B8:1A:2B:3C',
        status: 'ACTIVE',
      },
    ];
  };

  const getTicketStatsForCustomer = (customerId) => {
    const custTickets = tickets.filter((t) => t.customerId === customerId);
    const available = custTickets.filter((t) => t.status === 'ISSUED').length;
    const consumed = custTickets.filter((t) => t.status === 'CONSUMED').length;
    return { available, consumed };
  };

  const totalSensors = sensors.length;
  const totalConsumedTickets = tickets.filter((t) => t.status === 'CONSUMED').length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Quản Lý Người Mua & Thiết Bị Cảm Biến
            </h1>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded-full tabular-nums">
              {customers.length} Khách hàng • {totalSensors} Thiết bị
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý hồ sơ cơ sinh học, mã thiết bị (<span className="font-mono font-semibold text-teal-700">#XXXX</span>) và lịch sử phiên đo không giới hạn của từng khách hàng
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/sessions')}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-white border border-slate-200 text-slate-700 hover:border-teal-500 hover:text-teal-800 text-xs font-bold rounded-xl transition cursor-pointer min-h-[42px]"
          >
            <KeyRound className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <span>Quản Lý Phiên Đo &amp; Thiết Bị</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCustomerToEdit(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm Người Mua & Thiết Bị</span>
          </button>
        </div>
      </div>

      {/* Newly Credited Wallet Callout Banner */}
      {newlyIssuedBanner && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-2xl bg-emerald-50 text-emerald-950 border border-emerald-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-0.5">
            <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-800">
              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>Đã Cộng Lượt Quét Vào Ví Chung Của Khách Hàng</span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              Khách hàng: <span className="text-teal-700">{newlyIssuedBanner.customerName}</span> • Đã cộng:{' '}
              <span className="text-emerald-700">+{newlyIssuedBanner.count} lần quét</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setNewlyIssuedBanner(null)}
            aria-label="Đóng thông báo"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer self-end sm:self-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bento KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Thiết Bị Đã Cấp Cho Khách
            </span>
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1 block">
              {totalSensors}{' '}
              <span className="text-xs font-sans font-semibold text-teal-700">thiết bị</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
            <Cpu className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Quyền Quét Trên Thiết Bị
            </span>
            <span className="text-xl font-extrabold text-emerald-700 mt-1 block">
              Không giới hạn{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">trọn đời</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Phiên Đo Đã Ghi Nhận
            </span>
            <span className="text-2xl font-extrabold text-sky-700 font-mono tabular-nums mt-1 block">
              {totalConsumedTickets}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">phiên hoàn tất</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <Check className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs flex items-center"
        >
          <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="glass-card p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm khách hàng hoặc mã cảm biến"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo Tên người mua, SĐT, Mã KH..."
            className="w-full pl-9 pr-8 py-2.5 text-xs border border-slate-300 rounded-xl bg-slate-50/70 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600"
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

        <div className="text-xs text-slate-500">
          Khách hàng sau khi mua hoặc kích hoạt thiết bị bằng mã Serial có thể hiệu chuẩn và quét bàn chân (Trái / Phải) không giới hạn.
        </div>
      </div>

      {/* Buyers & Sensors Table */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-4 px-4">Người Mua Hàng</th>
                <th scope="col" className="py-4 px-4">Thiết Bị Đã Cấp (Mã Rút Gọn)</th>
                <th scope="col" className="py-4 px-4">Trạng Thái Quét</th>
                <th scope="col" className="py-4 px-4">Cỡ Giày & Thể Trạng</th>
                <th scope="col" className="py-4 px-4">Ghi Chú Bàn Chân</th>
                <th scope="col" className="py-4 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4"><div className="h-4 w-32 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-36 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-5 w-28 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-24 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-44 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4 text-right"><div className="h-8 w-32 bg-slate-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-slate-500">
                    <p className="font-semibold text-sm text-slate-800">
                      Không tìm thấy khách hàng phù hợp.
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((c, idx) => {
                  const custSensors = getSensorsForCustomer(c.id, idx);
                  const ticketStats = getTicketStatsForCustomer(c.id);

                  return (
                    <tr key={c.id} className="hover:bg-teal-50/40 transition">
                      {/* Buyer Name & Contact */}
                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${c.id}`)}
                          className="font-extrabold text-slate-900 hover:text-teal-700 text-sm text-left transition cursor-pointer"
                        >
                          {c.fullName}
                        </button>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {c.id} • {c.phoneNumber}
                        </div>
                      </td>

                      {/* Bound Sensor Code(s) */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {custSensors.map((s) => {
                            const shortId = s.shortCode || getSensorShortCode(s.sensorCode);
                            return (
                              <div
                                key={s.id}
                                className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-mono text-xs font-bold border border-teal-200"
                                title={`Mã đầy đủ: ${s.sensorCode}`}
                              >
                                <Cpu className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                                <span>#{shortId}</span>
                                <span className="text-[10px] text-slate-500">({s.sensorCode})</span>
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      {/* Scan Status */}
                      <td className="py-4 px-4">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-800 border-emerald-200">
                            Không giới hạn
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                            Đã đo: {ticketStats.consumed} phiên
                          </span>
                        </div>
                      </td>

                      {/* Anthropometrics */}
                      <td className="py-4 px-4 font-mono tabular-nums">
                        <div className="font-bold text-slate-900">Size EU {c.shoeSizeEu}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.heightCm} cm • {c.weightKg} kg
                        </div>
                      </td>

                      {/* Notes */}
                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-slate-600 text-xs line-clamp-2 leading-relaxed">
                          {c.medicalNotes || 'Chưa có ghi chú'}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/patients/${c.id}`)}
                            aria-label={`Xem chi tiết ${c.fullName}`}
                            className="p-2 text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                            title="Xem chi tiết thiết bị & ví lượt quét"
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
                            className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                            title="Sửa thông tin & cấp thêm thiết bị"
                          >
                            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {isClinician && (
                            <button
                              type="button"
                              onClick={() => requestDelete(c)}
                              aria-label={`Xóa ${c.fullName}`}
                              className="p-2 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition cursor-pointer min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          aria-describedby="delete-dialog-desc"
        >
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 max-w-md w-full p-6 text-slate-900">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="delete-dialog-title" className="text-base font-extrabold text-slate-900">
                  Xác Nhận Xóa Hồ Sơ Người Mua
                </h3>
                <p id="delete-dialog-desc" className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Bạn có chắc chắn muốn xóa hồ sơ người mua{' '}
                  <strong className="text-slate-900">{patientToDelete.fullName}</strong> (Mã:{' '}
                  <span className="font-mono text-teal-700">{patientToDelete.id}</span>)?
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setPatientToDelete(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition cursor-pointer min-h-[38px]"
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
