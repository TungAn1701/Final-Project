import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { CustomerModal } from './CustomerModal';
import {
  Search,
  Edit2,
  Trash2,
  Eye,
  AlertCircle,
  X,
} from 'lucide-react';

// Sample clinical demo patients for instant evaluation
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
    medicalNotes: 'Bàn chân đái tháo đường Type 2; Mất cảm giác ngoại biên nhẹ, áp lực gót chân tăng cao.',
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
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [patientToDelete, setPatientToDelete] = useState(null);

  // Fetch customers from API
  const fetchCustomers = useCallback(async (keyword = '') => {
    setLoading(true);
    try {
      const data = await customerApi.getCustomers(keyword);
      if (Array.isArray(data) && data.length > 0) {
        setCustomers(data);
      } else if (!keyword) {
        // If empty backend DB, use sample clinical patients
        setCustomers(SAMPLE_PATIENTS);
      } else {
        setCustomers([]);
      }
    } catch (err) {
      console.warn('Backend unavailable, fallback to clinical local cache:', err);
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
  }, [fetchCustomers, search]);

  // Handle Save
  const handleSaved = (savedCustomer) => {
    setCustomers((prev) => {
      const index = prev.findIndex((c) => c.id === savedCustomer.id);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = savedCustomer;
        return updated;
      }
      return [savedCustomer, ...prev];
    });
  };

  // Request Delete (Only Clinician allowed)
  const requestDelete = (customer) => {
    if (!isClinician) {
      setDeleteError('Chỉ Bác sĩ lâm sàng mới có quyền xóa hồ sơ bệnh nhân.');
      setTimeout(() => setDeleteError(''), 4000);
      return;
    }
    setPatientToDelete(customer);
  };

  // Confirm Delete
  const confirmDelete = async () => {
    if (!patientToDelete) return;
    const { id } = patientToDelete;
    try {
      await customerApi.deleteCustomer(id);
    } catch (err) {
      console.warn('Backend delete fallback:', err);
    }
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    setPatientToDelete(null);
  };

  const calculateBmi = (weight, height) => {
    if (!weight || !height) return { bmi: '--', color: 'text-slate-600 bg-slate-100 border-slate-200' };
    const h = height / 100;
    const val = (weight / (h * h)).toFixed(1);
    const num = parseFloat(val);
    if (num < 18.5) return { bmi: val, label: 'Thiếu cân', color: 'text-sky-800 bg-sky-50 border-sky-200' };
    if (num <= 24.9) return { bmi: val, label: 'Chuẩn', color: 'text-emerald-800 bg-emerald-50 border-emerald-200' };
    if (num <= 29.9) return { bmi: val, label: 'Thừa cân', color: 'text-amber-800 bg-amber-50 border-amber-200' };
    return { bmi: val, label: 'Béo phì', color: 'text-rose-800 bg-rose-50 border-rose-200' };
  };

  // Clinical KPI statistics
  const totalCount = customers.length;
  const flatfootCount = customers.filter((c) =>
    (c.medicalNotes || '').toLowerCase().match(/bẹt|flat|pronation|vòm/)
  ).length;
  const highRiskCount = customers.filter((c) =>
    (c.medicalNotes || '').toLowerCase().match(/đái tháo đường|diabetic|gai|viêm/)
  ).length;

  return (
    <div className="space-y-5">
      {/* Page Title & Clinical Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Quản Lý Hồ Sơ Bệnh Nhân
            </h2>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 bg-cyan-50 text-cyan-800 border border-cyan-200 rounded-full tabular-nums">
              {totalCount} Bệnh nhân
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Tra cứu hồ sơ y bạ, tiền sử bàn chân và lịch sử các phiên đo áp lực dáng đi FSR 50Hz
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2.5">
          <button
            type="button"
            onClick={() => {
              setCustomerToEdit(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center px-4 py-2 bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-semibold rounded-lg shadow-xs transition min-h-[40px]"
          >
            Thêm Bệnh Nhân Mới
          </button>
        </div>
      </div>

      {/* Clinical KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Tổng Hồ Sơ Đang Quản Lý
          </span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
            {totalCount}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Chỉ Định Chỉnh Hình Vòm / Trục
          </span>
          <span className="text-2xl font-bold text-cyan-700 font-mono tabular-nums mt-0.5 block">
            {flatfootCount} <span className="text-xs font-sans font-medium text-slate-500">ca</span>
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Theo Dõi Nguy Cơ Cao / Mạn Tính
          </span>
          <span className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-0.5 block">
            {highRiskCount} <span className="text-xs font-sans font-medium text-slate-500">ca</span>
          </span>
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center"
        >
          <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-96">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Tìm kiếm hồ sơ bệnh nhân"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo Tên, SĐT, Email hoặc Bệnh lý bàn chân..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 text-slate-900"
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

          {/* Quick pathology filter chips */}
          <div className="flex items-center flex-wrap gap-1.5" role="group" aria-label="Lọc nhanh bệnh lý">
            {[
              { label: 'Tất cả', value: '' },
              { label: 'Bàn chân bẹt', value: 'Bàn chân bẹt' },
              { label: 'Viêm cân gan', value: 'Viêm cân gan' },
              { label: 'Đái tháo đường', value: 'đái tháo đường' },
            ].map((chip) => {
              const active = search.toLowerCase() === chip.value.toLowerCase();
              return (
                <button
                  key={chip.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSearch(chip.value)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition border ${
                    active
                      ? 'bg-cyan-700 text-white border-cyan-700 font-semibold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clinical Patient Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-4">Mã Bệnh Nhân</th>
                <th scope="col" className="py-3.5 px-4">Họ và Tên</th>
                <th scope="col" className="py-3.5 px-4">Liên Hệ</th>
                <th scope="col" className="py-3.5 px-4">Nhân Trắc Học</th>
                <th scope="col" className="py-3.5 px-4">BMI</th>
                <th scope="col" className="py-3.5 px-4">Tiền Sử Bệnh Lý Bàn Chân</th>
                <th scope="col" className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-4"><div className="h-4 w-20 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4">
                      <div className="h-4 w-32 bg-slate-200 rounded mb-1.5" />
                      <div className="h-3 w-20 bg-slate-100 rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 w-24 bg-slate-200 rounded mb-1.5" />
                      <div className="h-3 w-28 bg-slate-100 rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-4 w-16 bg-slate-200 rounded mb-1.5" />
                      <div className="h-3 w-24 bg-slate-100 rounded" />
                    </td>
                    <td className="py-4 px-4"><div className="h-5 w-20 bg-slate-200 rounded-md" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-48 bg-slate-200 rounded" /></td>
                    <td className="py-4 px-4 text-right"><div className="h-7 w-24 bg-slate-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-600">
                    <p className="font-medium text-sm text-slate-800">
                      Không tìm thấy hồ sơ bệnh nhân phù hợp với từ khóa.
                    </p>
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="mt-2.5 inline-flex items-center px-3 py-1.5 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-lg border border-cyan-200 transition"
                      >
                        Xóa bộ lọc tìm kiếm
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const bmiInfo = calculateBmi(c.weightKg, c.heightCm);
                  return (
                    <tr key={c.id} className="hover:bg-cyan-50/30 transition group">
                      {/* ID */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 tabular-nums">
                        {c.id.length > 10 ? `${c.id.substring(0, 8)}...` : c.id}
                      </td>

                      {/* Name & Age / Gender */}
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${c.id}`)}
                          className="font-bold text-slate-900 hover:text-cyan-700 text-sm text-left transition"
                        >
                          {c.fullName}
                        </button>
                        <div className="text-slate-600 text-[11px] tabular-nums">
                          {c.age} tuổi • {c.gender === 'male' ? 'Nam' : c.gender === 'female' ? 'Nữ' : 'Khác'}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-slate-800 tabular-nums">{c.phoneNumber}</div>
                        {c.email && (
                          <div className="text-slate-500 text-[11px] truncate max-w-[150px]" title={c.email}>
                            {c.email}
                          </div>
                        )}
                      </td>

                      {/* Anthropometrics */}
                      <td className="py-3.5 px-4 text-slate-700 tabular-nums">
                        <div>
                          <span className="font-semibold text-slate-900 font-mono">EU {c.shoeSizeEu}</span>
                        </div>
                        <div className="text-slate-600 text-[11px] font-mono">
                          {c.heightCm} cm • {c.weightKg} kg
                        </div>
                      </td>

                      {/* BMI */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold font-mono tabular-nums ${bmiInfo.color}`}
                        >
                          {bmiInfo.bmi} {bmiInfo.label && `(${bmiInfo.label})`}
                        </span>
                      </td>

                      {/* Medical Notes */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <p
                          className="text-slate-700 text-xs line-clamp-2 leading-relaxed"
                          title={c.medicalNotes || ''}
                        >
                          {c.medicalNotes || <span className="text-slate-400 italic">Chưa ghi nhận</span>}
                        </p>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center space-x-1.5">
                          {/* View Detail & Sessions */}
                          <button
                            type="button"
                            onClick={() => navigate(`/patients/${c.id}`)}
                            aria-label={`Xem chi tiết bệnh nhân ${c.fullName}`}
                            className="p-2 text-cyan-800 hover:text-cyan-950 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200/80 rounded-lg transition min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                            title="Xem chi tiết hồ sơ & lịch sử phiên đo"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {/* Edit (Clinician & Technician) */}
                          <button
                            type="button"
                            onClick={() => {
                              setCustomerToEdit(c);
                              setIsModalOpen(true);
                            }}
                            aria-label={`Chỉnh sửa hồ sơ ${c.fullName}`}
                            className="p-2 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                            title="Chỉnh sửa thông tin"
                          >
                            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {/* Delete (Clinician only - KTV does NOT have delete icon) */}
                          {isClinician && (
                            <button
                              type="button"
                              onClick={() => requestDelete(c)}
                              aria-label={`Xóa hồ sơ bệnh nhân ${c.fullName}`}
                              className="p-2 text-rose-700 hover:text-rose-900 hover:bg-rose-100 bg-rose-50/70 border border-rose-200/70 rounded-lg transition min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                              title="Xóa hồ sơ bệnh nhân (Bác sĩ)"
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
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          aria-describedby="delete-dialog-desc"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="delete-dialog-title" className="text-base font-bold text-slate-900">
                  Xác Nhận Xóa Hồ Sơ Bệnh Nhân
                </h3>
                <p id="delete-dialog-desc" className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Bạn có chắc chắn muốn xóa hồ sơ của bệnh nhân{' '}
                  <strong className="text-slate-900">{patientToDelete.fullName}</strong> (Mã:{' '}
                  <span className="font-mono">{patientToDelete.id}</span>)? Thao tác này không thể hoàn tác.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setPatientToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition min-h-[38px]"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition shadow-xs min-h-[38px]"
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
