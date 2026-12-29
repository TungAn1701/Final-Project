import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { paymentApi } from '../../api/paymentApi';
import { sessionApi } from '../../api/sessionApi';
import { getSensorShortCode } from '../../api/verificationStore';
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

export const CustomerList = () => {
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customers, setCustomers] = useState([]);
  // null = could not be loaded from the server
  const [devices, setDevices] = useState([]);
  const [allSessions, setAllSessions] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [patientToDelete, setPatientToDelete] = useState(null);
  const [newCustomerBanner, setNewCustomerBanner] = useState(null);

  const refreshDevicesAndSessions = useCallback(async () => {
    const [deviceResult, sessionResult] = await Promise.allSettled([
      paymentApi.getIssuedDevices(),
      sessionApi.getAllSessions(),
    ]);
    setDevices(deviceResult.status === 'fulfilled' ? deviceResult.value : null);
    setAllSessions(sessionResult.status === 'fulfilled' ? sessionResult.value : null);
  }, []);

  const fetchCustomers = useCallback(async (keyword = '') => {
    setLoading(true);
    try {
      setCustomers(await customerApi.getCustomers(keyword));
      setLoadError('');
    } catch {
      setCustomers([]);
      setLoadError('Không tải được danh sách khách hàng từ máy chủ. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers(search);
  }, [fetchCustomers, search]);

  useEffect(() => {
    refreshDevicesAndSessions();
  }, [refreshDevicesAndSessions]);

  const handleSaved = (savedCustomer, { devices: newDevices, deviceErrors }) => {
    setCustomers((prev) => {
      const index = prev.findIndex((c) => c.id === savedCustomer.id);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = savedCustomer;
        return updated;
      }
      return [savedCustomer, ...prev];
    });
    refreshDevicesAndSessions();
    if (!customerToEdit || newDevices.length > 0 || deviceErrors.length > 0) {
      setNewCustomerBanner({
        customerName: savedCustomer.fullName,
        created: !customerToEdit,
        sensorCodes: newDevices.map((d) => d.sensorCode),
        deviceErrors,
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
      setCustomers((prev) => prev.filter((c) => c.id !== id));
    } catch (error) {
      setDeleteError(
        error?.response?.data?.message || 'Máy chủ chưa xóa được hồ sơ này. Vui lòng thử lại sau.'
      );
      setTimeout(() => setDeleteError(''), 6000);
    }
    setPatientToDelete(null);
  };

  const totalDevices = devices ? devices.length : '--';
  const completedSessions = allSessions?.filter((s) => s.status === 'COMPLETED');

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
              {customers.length} Khách hàng • {totalDevices} Thiết bị
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý hồ sơ cơ sinh học, mã thiết bị (<span className="font-mono font-semibold text-teal-700">#XXXX</span>) và lịch sử phiên đo của từng khách hàng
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

      {/* New Customer Callout Banner */}
      {newCustomerBanner && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-2xl bg-emerald-50 text-emerald-950 border border-emerald-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-0.5">
            <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-800">
              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>{newCustomerBanner.created ? 'Đã Tạo Hồ Sơ' : 'Đã Lưu Hồ Sơ'}</span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              Khách hàng: <span className="text-teal-700">{newCustomerBanner.customerName}</span>
              {newCustomerBanner.sensorCodes.length > 0 && (
                <>
                  {' '}• Thiết bị:{' '}
                  <span className="text-emerald-700">{newCustomerBanner.sensorCodes.join(', ')}</span>
                </>
              )}
            </div>
            {newCustomerBanner.deviceErrors.map((message) => (
              <div key={message} role="alert" className="text-xs font-semibold text-rose-700">
                Chưa gán được thiết bị: {message}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setNewCustomerBanner(null)}
            aria-label="Đóng thông báo"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer self-end sm:self-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bento KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card bento-animate p-5 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Thiết Bị Đã Cấp Cho Khách
            </span>
            <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1 block">
              {totalDevices}{' '}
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
              Phiên Đo Đã Ghi Nhận
            </span>
            <span className="text-2xl font-extrabold text-sky-700 font-mono tabular-nums mt-1 block">
              {completedSessions ? completedSessions.length : '--'}{' '}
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
          Khách hàng sau khi mua hoặc kích hoạt thiết bị bằng mã Serial có thể hiệu chuẩn và quét bàn chân (Trái / Phải).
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
                <th scope="col" className="py-4 px-4">Phiên Đã Đo</th>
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
                      {loadError || 'Không tìm thấy khách hàng phù hợp.'}
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const custDevices = devices?.filter((d) => d.customerId === c.id);
                  const sessionCount = completedSessions?.filter((s) => s.customerId === c.id).length;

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
                          {!custDevices && <span className="text-slate-500">Không tải được</span>}
                          {custDevices?.length === 0 && <span className="text-slate-500">Chưa có thiết bị</span>}
                          {custDevices?.map((s) => {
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
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                            Đã đo: {sessionCount ?? '--'} phiên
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
                            title="Xem chi tiết thiết bị & phiên đo"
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
