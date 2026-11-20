import React, { useState, useEffect, useRef } from 'react';
import { X, Save, AlertCircle, Plus, Check, Cpu } from 'lucide-react';
import { customerApi } from '../../api/customerApi';
import {
  verificationStore,
  generateSensorSerial,
} from '../../api/verificationStore';

const COMMON_CONDITIONS = [
  'Bàn chân bẹt (Flat Foot)',
  'Viêm cân gan chân (Plantar Fasciitis)',
  'Lệch gót ngoài (Overpronation)',
  'Lệch gót trong (Supination)',
  'Gai xương gót chân (Heel Spur)',
  'Bàn chân đái tháo đường (Diabetic Foot)',
  'Đau khớp gối do lệch trục bàn chân',
];

export const CustomerModal = ({ isOpen, onClose, customerToEdit, onSaved }) => {
  const [formData, setFormData] = useState({
    fullName: '',
    phoneNumber: '',
    email: '',
    age: 30,
    gender: 'male',
    shoeSizeEu: 41.0,
    weightKg: 68.0,
    heightCm: 172.0,
    address: '',
    medicalNotes: '',
    sensorCode: '',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    initialTickets: 1,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (customerToEdit) {
      const boundSensor = verificationStore.getSensorByCustomerId(customerToEdit.id);
      setFormData({
        fullName: customerToEdit.fullName || '',
        phoneNumber: customerToEdit.phoneNumber || '',
        email: customerToEdit.email || '',
        age: customerToEdit.age || 30,
        gender: customerToEdit.gender || 'male',
        shoeSizeEu: customerToEdit.shoeSizeEu || 41.0,
        weightKg: customerToEdit.weightKg || 68.0,
        heightCm: customerToEdit.heightCm || 172.0,
        address: customerToEdit.address || '',
        medicalNotes: customerToEdit.medicalNotes || '',
        sensorCode: boundSensor?.sensorCode || generateSensorSerial(),
        deviceMac: boundSensor?.deviceMac || 'E4:65:B8:1A:2B:3C',
        initialTickets: 0,
      });
    } else {
      setFormData({
        fullName: '',
        phoneNumber: '',
        email: '',
        age: 30,
        gender: 'male',
        shoeSizeEu: 41.0,
        weightKg: 68.0,
        heightCm: 172.0,
        address: '',
        medicalNotes: '',
        sensorCode: generateSensorSerial(),
        deviceMac: 'E4:65:B8:3F:9A:1C',
        initialTickets: 1,
      });
    }
    setError('');
  }, [customerToEdit, isOpen]);

  // Focus management and Escape key to close modal
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  // Calculate live BMI
  const heightM = (formData.heightCm || 170) / 100;
  const bmi = (formData.weightKg / (heightM * heightM)).toFixed(1);

  const getBmiLabel = (val) => {
    const num = parseFloat(val);
    if (num < 18.5)
      return { text: 'Thiếu cân', color: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/30' };
    if (num <= 24.9)
      return { text: 'Bình thường', color: 'text-[#22C55E] bg-[#22C55E]/15 border-[#22C55E]/30' };
    if (num <= 29.9)
      return { text: 'Thừa cân', color: 'text-[#FDE68A] bg-[#F59E0B]/15 border-[#F59E0B]/30' };
    return { text: 'Béo phì', color: 'text-[#FCA5A5] bg-[#EF4444]/15 border-[#EF4444]/30' };
  };

  const handleAddCondition = (condition) => {
    if (!formData.medicalNotes.includes(condition)) {
      setFormData((prev) => ({
        ...prev,
        medicalNotes: prev.medicalNotes
          ? `${prev.medicalNotes}; ${condition}`
          : condition,
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      setError('Họ và tên người mua không được để trống.');
      return;
    }
    if (!formData.phoneNumber.trim()) {
      setError('Số điện thoại liên hệ là bắt buộc.');
      return;
    }
    if (!formData.sensorCode.trim()) {
      setError('Vui lòng nhập hoặc tạo Mã Cảm Biến bàn giao cho khách.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      let saved;
      try {
        if (customerToEdit && customerToEdit.id) {
          saved = await customerApi.updateCustomer(customerToEdit.id, formData);
        } else {
          saved = await customerApi.createCustomer(formData);
        }
      } catch {
        // Offline / local fallback so Admin can still register buyers seamlessly
        saved = {
          ...formData,
          id:
            customerToEdit?.id ||
            `CUST-${Math.floor(1000 + Math.random() * 9000)}`,
          createdAt: customerToEdit?.createdAt || new Date().toISOString(),
        };
      }

      // Bind Sensor Device to Customer & optionally issue initial One-Time Measurement Code(s)
      const sensorRecord = verificationStore.upsertSensorForCustomer(
        saved,
        formData.sensorCode.trim().toUpperCase(),
        formData.deviceMac.trim()
      );

      let issuedTickets = [];
      if (!customerToEdit && Number(formData.initialTickets) > 0) {
        issuedTickets = verificationStore.issueTicket({
          customerId: saved.id,
          customerName: saved.fullName,
          sensorCode: sensorRecord.sensorCode,
          quantity: Number(formData.initialTickets),
        });
      }

      onSaved(saved, sensorRecord, issuedTickets);
      onClose();
    } catch (err) {
      console.error('Lỗi khi lưu khách hàng:', err);
      setError('Không thể lưu thông tin khách hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0F172A]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="glass-panel rounded-3xl border border-white/15 max-w-2xl w-full overflow-hidden max-h-[92dvh] flex flex-col text-[#F8FAFC]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#0F172A]/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <div>
            <h3 id="customer-modal-title" className="text-base font-bold font-mono text-[#F8FAFC]">
              {customerToEdit
                ? 'Cập Nhật Người Mua & Mã Cảm Biến'
                : 'Đăng Ký Người Mua Cảm Biến Mới'}
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Gắn Mã Cảm Biến chính hãng và cấp Mã Lượt Đo 1 Lần cho khách hàng
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="text-[#94A3B8] hover:text-[#F8FAFC] p-2 rounded-xl hover:bg-white/10 transition cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 bg-[#EF4444]/15 border border-[#EF4444]/40 rounded-xl text-[#FCA5A5] text-xs flex items-center"
            >
              <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Sensor Hardware Binding Block */}
          <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#22C55E]/35 space-y-3">
            <div className="flex items-center space-x-2 text-xs font-mono font-bold text-[#22C55E] uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
              <span>ĐỊNH DANH THIẾT BỊ CẢM BIẾN BÁN RA</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="cust-sensor-code" className="block text-[11px] font-mono font-bold text-[#94A3B8] mb-1">
                  Mã Cảm Biến (Sensor ID) *
                </label>
                <input
                  id="cust-sensor-code"
                  type="text"
                  value={formData.sensorCode}
                  onChange={(e) =>
                    setFormData({ ...formData, sensorCode: e.target.value.toUpperCase() })
                  }
                  required
                  className="w-full px-3 py-2 text-xs font-mono font-bold border border-[#38BDF8]/40 rounded-xl bg-[#1B2336] text-[#38BDF8] focus:outline-none focus:border-[#22C55E]"
                />
              </div>

              <div>
                <label htmlFor="cust-mac" className="block text-[11px] font-mono font-bold text-[#94A3B8] mb-1">
                  Địa Chỉ BLE MAC
                </label>
                <input
                  id="cust-mac"
                  type="text"
                  value={formData.deviceMac}
                  onChange={(e) => setFormData({ ...formData, deviceMac: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-[#475569] rounded-xl bg-[#1B2336] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E]"
                />
              </div>

              {!customerToEdit && (
                <div>
                  <label htmlFor="cust-init-tickets" className="block text-[11px] font-mono font-bold text-[#94A3B8] mb-1">
                    Số Mã Lượt Đo Cấp Kèm
                  </label>
                  <select
                    id="cust-init-tickets"
                    value={formData.initialTickets}
                    onChange={(e) =>
                      setFormData({ ...formData, initialTickets: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs font-mono font-bold border border-[#22C55E]/40 rounded-xl bg-[#1B2336] text-[#22C55E] focus:outline-none focus:border-[#22C55E]"
                  >
                    <option value={1}>Tặng kèm 1 mã đo (1 lần)</option>
                    <option value={2}>Cấp kèm 2 mã đo</option>
                    <option value={3}>Cấp kèm 3 mã đo</option>
                    <option value={5}>Gói 5 mã đo</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Row 1: Name and Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust-fullname" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
                Họ và Tên Người Mua Hàng <span className="text-[#EF4444]">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="cust-fullname"
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Nguyễn Văn A"
                required
                className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E]"
              />
            </div>

            <div>
              <label htmlFor="cust-phone" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
                Số Điện Thoại <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="0912 345 678"
                required
                className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] font-mono focus:outline-none focus:border-[#22C55E]"
              />
            </div>
          </div>

          {/* Row 2: Email, Age, Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cust-email" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
                Email
              </label>
              <input
                id="cust-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="buyer@example.com"
                className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E]"
              />
            </div>

            <div>
              <label htmlFor="cust-age" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
                Tuổi
              </label>
              <input
                id="cust-age"
                type="number"
                min="5"
                max="100"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] font-mono tabular-nums focus:outline-none focus:border-[#22C55E]"
              />
            </div>

            <div>
              <label htmlFor="cust-gender" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
                Giới tính
              </label>
              <select
                id="cust-gender"
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E]"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>
          </div>

          {/* Row 3: Anthropometrics */}
          <div className="p-4 bg-[#0F172A]/85 border border-white/10 rounded-2xl">
            <div className="text-xs font-mono font-bold text-[#38BDF8] uppercase tracking-wider mb-3">
              THÔNG SỐ CỠ GIÀY & THỂ TRẠNG
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cust-shoesize" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                  Cỡ Giày Cảm Biến (EU)
                </label>
                <input
                  id="cust-shoesize"
                  type="number"
                  step="0.5"
                  min="32"
                  max="48"
                  value={formData.shoeSizeEu}
                  onChange={(e) =>
                    setFormData({ ...formData, shoeSizeEu: parseFloat(e.target.value) || 40 })
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-[#475569] rounded-lg bg-[#1B2336] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E] tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="cust-height" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                  Chiều Cao (cm)
                </label>
                <input
                  id="cust-height"
                  type="number"
                  step="0.5"
                  min="100"
                  max="230"
                  value={formData.heightCm}
                  onChange={(e) =>
                    setFormData({ ...formData, heightCm: parseFloat(e.target.value) || 170 })
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-[#475569] rounded-lg bg-[#1B2336] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E] tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="cust-weight" className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                  Cân Nặng (kg)
                </label>
                <input
                  id="cust-weight"
                  type="number"
                  step="0.5"
                  min="20"
                  max="200"
                  value={formData.weightKg}
                  onChange={(e) =>
                    setFormData({ ...formData, weightKg: parseFloat(e.target.value) || 65 })
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-[#475569] rounded-lg bg-[#1B2336] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E] tabular-nums"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[#94A3B8] mb-1">
                  Chỉ Số BMI
                </span>
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#1B2336] border border-[#475569] rounded-lg text-sm font-mono font-bold text-[#F8FAFC] tabular-nums">
                  <span>{bmi}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border font-sans font-semibold ${getBmiLabel(bmi).color}`}
                  >
                    {getBmiLabel(bmi).text}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 4: Address */}
          <div>
            <label htmlFor="cust-address" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1">
              Địa Chỉ Giao Nhận Cảm Biến
            </label>
            <input
              id="cust-address"
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Số nhà, đường, quận, thành phố"
              className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E]"
            />
          </div>

          {/* Row 5: Medical Notes */}
          <div>
            <label htmlFor="cust-notes" className="block text-xs font-mono font-bold text-[#F8FAFC] mb-1.5">
              Ghi Chú Tình Trạng Bàn Chân / Yêu Cầu Đo
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Gợi ý tình trạng bàn chân">
              {COMMON_CONDITIONS.map((cond) => {
                const isIncluded = formData.medicalNotes.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    aria-pressed={isIncluded}
                    onClick={() => handleAddCondition(cond)}
                    className={`text-[11px] px-2.5 py-1 rounded-full border flex items-center transition cursor-pointer ${
                      isIncluded
                        ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40 font-semibold'
                        : 'bg-[#0F172A] hover:bg-[#272F42] text-[#94A3B8] border-white/10'
                    }`}
                  >
                    {isIncluded ? (
                      <Check className="w-3 h-3 mr-1 text-[#22C55E]" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3 h-3 mr-1 text-[#94A3B8]" aria-hidden="true" />
                    )}
                    {cond}
                  </button>
                );
              })}
            </div>
            <textarea
              id="cust-notes"
              rows="2"
              value={formData.medicalNotes}
              onChange={(e) => setFormData({ ...formData, medicalNotes: e.target.value })}
              placeholder="Ghi chú tình trạng bàn chân hoặc cấu hình cảm biến..."
              className="w-full px-3.5 py-2 text-sm border border-[#475569] rounded-xl bg-[#0F172A] text-[#F8FAFC] focus:outline-none focus:border-[#22C55E] leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-mono font-bold text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#272F42] rounded-xl transition cursor-pointer min-h-[40px]"
            >
              Hủy Bỏ
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-5 py-2 text-xs font-mono font-bold text-[#0F172A] bg-[#22C55E] hover:bg-[#16A34A] rounded-xl transition cursor-pointer disabled:opacity-50 shadow-[0_0_20px_rgba(34,197,94,0.3)] min-h-[40px]"
            >
              <Save className="w-4 h-4 mr-2 stroke-[2.2]" aria-hidden="true" />
              {loading
                ? 'Đang Lưu...'
                : customerToEdit
                ? 'Lưu Cập Nhật'
                : 'Tạo Hồ Sơ & Cấp Mã'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
