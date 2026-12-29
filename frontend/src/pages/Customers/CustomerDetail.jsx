import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { paymentApi } from '../../api/paymentApi';
import { getSensorShortCode } from '../../api/verificationStore';
import { scanHistory } from '../../api/scanHistory';
import { SimulatedBadge } from '../../components/CustomerPortal/ScanHistoryList';
import { CustomerModal } from './CustomerModal';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Cpu,
  KeyRound,
  Plus,
} from 'lucide-react';

export const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isClinician } = useAuth();

  const [customer, setCustomer] = useState(null);
  // null = could not be loaded from the server
  const [customerSensors, setCustomerSensors] = useState([]);
  const [actionErrors, setActionErrors] = useState([]);
  const [focusDevice, setFocusDevice] = useState(false);
  // Scans stored on the server; null = could not be loaded
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const loadDevices = useCallback(async () => {
    try {
      const wallet = await paymentApi.getWalletSummary(id);
      setCustomerSensors(wallet.devices || []);
    } catch {
      setCustomerSensors(null);
    }
  }, [id]);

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
      loadDevices();

      try {
        setScans(await scanHistory.listForCustomer(id, custData?.fullName));
      } catch {
        setScans(null);
      }
    } finally {
      setLoading(false);
    }
  }, [id, loadDevices]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignExtraDevice = () => {
    setFocusDevice(true);
    setIsEditModalOpen(true);
  };

  const handleOpenHeatmap = async (scan) => {
    let record = scan;
    try {
      record = await scanHistory.withFootsteps(scan);
    } catch {
      setActionErrors(['Không tải được dữ liệu của lần đo này. Vui lòng thử lại.']);
      return;
    }
    setActiveHeatmapSession({ ...record.session, title: `${record.id} • ${record.deviceName}` });
    setActiveFootsteps(record.footsteps);
    setIsHeatmapOpen(true);
  };

  const confirmDeleteCustomer = async () => {
    if (!isClinician) return;
    try {
      await customerApi.deleteCustomer(id);
      navigate('/patients');
    } catch (error) {
      setActionErrors([
        error?.response?.data?.message || 'Máy chủ chưa xóa được hồ sơ này. Vui lòng thử lại sau.',
      ]);
      setIsDeleteConfirmOpen(false);
    }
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
            onClick={() => {
              setFocusDevice(false);
              setIsEditModalOpen(true);
            }}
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

      {actionErrors.length > 0 && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-semibold space-y-1"
        >
          {actionErrors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}

      {/* Hardware Sensor Card(s) + Buyer Profile Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bound Sensor Hardware List Card */}
        <div className="lg:col-span-5 glass-card p-6 rounded-3xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center space-x-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-800">
                <Cpu className="w-4 h-4 text-teal-600" aria-hidden="true" />
                <span>Thiết Bị Đã Cấp ({customerSensors ? customerSensors.length : '--'})</span>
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
              {!customerSensors && (
                <p className="text-xs text-slate-500">Không tải được danh sách thiết bị từ máy chủ.</p>
              )}
              {customerSensors?.length === 0 && (
                <p className="text-xs text-slate-500">Khách hàng chưa có thiết bị nào.</p>
              )}
              {customerSensors?.map((s) => {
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

          <div className="pt-3 border-t border-slate-200/80 text-xs">
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200">
              <span className="text-[11px] text-sky-900 font-semibold block">Đã Quét Hoàn Tất</span>
              <span className="text-lg font-mono font-extrabold text-sky-700">
                {scans ? scans.length : '--'} phiên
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
                Khách hàng có thể tự cập nhật cân nặng, chiều cao, cỡ giày trong hồ sơ của mình
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 bg-teal-50 rounded-lg text-teal-800 font-bold border border-teal-200">
              {customer?.gender === 'male' ? 'Nam' : 'Nữ'}, {customer?.age} tuổi
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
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
                Lịch Sử Phiên Quét Của Khách Hàng ({scans ? scans.length : '--'} Phiên)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Khách hàng có thể xem lại bản đồ áp lực bàn chân (1-3-1-1) bất kỳ lúc nào
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th scope="col" className="py-3.5 px-5">Mã Phiên</th>
                <th scope="col" className="py-3.5 px-5">Thiết Bị Đã Quét</th>
                <th scope="col" className="py-3.5 px-5">Thời Điểm Đo</th>
                <th scope="col" className="py-3.5 px-5">Thông Số Thu Được</th>
                <th scope="col" className="py-3.5 px-5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {!scans?.length ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-500">
                    {scans ? 'Chưa có phiên đo nào.' : 'Không tải được phiên đo từ máy chủ.'}
                  </td>
                </tr>
              ) : (
                scans.map((s) => (
                  <tr key={s.id} className="hover:bg-teal-50/40 transition">
                    <td className="py-4 px-5 font-mono text-slate-700 font-bold">{s.id}</td>
                    <td className="py-4 px-5 text-teal-800 font-semibold">{s.deviceName}</td>
                    <td className="py-4 px-5 text-slate-600">
                      <span className="font-mono block">
                        {s.measuredAt ? new Date(s.measuredAt).toLocaleString('vi-VN') : '--'}
                      </span>
                      <span className="font-mono font-bold text-teal-700 mr-2">{s.resultSummary.steps} bước</span>
                      {s.simulated && <SimulatedBadge />}
                    </td>
                    <td className="py-4 px-5">
                      <span className="font-bold text-slate-900">{s.resultSummary.archType}</span>
                      {s.resultSummary.analyzed && (
                        <span className="block text-[11px] text-teal-700 font-mono">
                          Vòm {s.resultSummary.archSupportMm ?? '--'}mm • {s.resultSummary.tpuHardness}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenHeatmap(s)}
                        className="inline-flex items-center px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer min-h-[36px]"
                      >
                        Xem Bản Đồ 2D
                      </button>
                    </td>
                  </tr>
                ))
              )}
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
        focusDevice={focusDevice}
        onSaved={(updated, { deviceErrors }) => {
          setCustomer(updated);
          setActionErrors(deviceErrors);
          loadDevices();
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
