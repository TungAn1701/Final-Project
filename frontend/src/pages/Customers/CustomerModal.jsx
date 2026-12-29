import React, { useState, useEffect, useRef } from 'react';
import { X, Save, AlertCircle, Plus, Check, Cpu } from 'lucide-react';
import { customerApi } from '../../api/customerApi';
import { paymentApi } from '../../api/paymentApi';

const COMMON_CONDITIONS = [
  'Bàn chân bẹt (Flat Foot)',
  'Viêm cân gan chân (Plantar Fasciitis)',
  'Lệch gót ngoài (Overpronation)',
  'Lệch gót trong (Supination)',
  'Gai xương gót chân (Heel Spur)',
  'Bàn chân đái tháo đường (Diabetic Foot)',
  'Đau khớp gối do lệch trục bàn chân',
];

const isValidPhone = (phone) => /^0\d{9}$/.test(phone.replace(/[\s.-]/g, ''));

const deviceSizeFor = (shoeSizeEu) => {
  if (shoeSizeEu < 39) return 'S';
  return shoeSizeEu < 43 ? 'M' : 'L';
};

export const CustomerModal = ({ isOpen, onClose, customerToEdit, onSaved, focusDevice = false }) => {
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
  });
  const [serials, setSerials] = useState(['', '']);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const nameInputRef = useRef(null);
  const serialInputRef = useRef(null);

  useEffect(() => {
    if (customerToEdit) {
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
      });
    }
    setSerials(['', '']);
    setError('');
  }, [customerToEdit, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      (focusDevice ? serialInputRef : nameInputRef).current?.focus();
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
  }, [isOpen, loading, onClose, focusDevice]);

  if (!isOpen) return null;

  const heightM = (formData.heightCm || 170) / 100;
  const bmi = (formData.weightKg / (heightM * heightM)).toFixed(1);

  const getBmiLabel = (val) => {
    const num = parseFloat(val);
    if (num < 18.5)
      return { text: 'Thiếu cân', color: 'text-sky-700 bg-sky-50 border-sky-200' };
    if (num <= 24.9)
      return { text: 'Bình thường', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    if (num <= 29.9)
      return { text: 'Thừa cân', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    return { text: 'Béo phì', color: 'text-rose-700 bg-rose-50 border-rose-200' };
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
    if (formData.phoneNumber !== customerToEdit?.phoneNumber && !isValidPhone(formData.phoneNumber)) {
      setError('Số điện thoại phải có đúng 10 chữ số và bắt đầu bằng số 0.');
      return;
    }

    setLoading(true);
    setError('');

    let saved;
    try {
      saved = customerToEdit?.id
        ? await customerApi.updateCustomer(customerToEdit.id, formData)
        : await customerApi.createCustomer(formData);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Máy chủ chưa lưu được hồ sơ này. Thông tin bạn nhập vẫn còn, vui lòng thử lại sau.'
      );
      setLoading(false);
      return;
    }

    // The profile is saved from here on; a rejected serial is reported without hiding that
    const devices = [];
    const deviceErrors = [];
    for (const serial of new Set(serials.map((s) => s.trim()).filter(Boolean))) {
      try {
        const result = await paymentApi.activateDeviceBySerial(saved.id, {
          sensorCode: serial,
          deviceSize: deviceSizeFor(saved.shoeSizeEu || formData.shoeSizeEu),
        });
        devices.push(result.device);
      } catch (err) {
        deviceErrors.push(err?.response?.data?.message || `Chưa gán được thiết bị ${serial}, vui lòng thử lại.`);
      }
    }

    setLoading(false);
    onSaved(saved, { devices, deviceErrors });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-2xl w-full overflow-hidden max-h-[92dvh] flex flex-col text-slate-900">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 id="customer-modal-title" className="text-base font-extrabold">
              {customerToEdit
                ? 'Cập Nhật Người Mua & Thiết Bị Cảm Biến'
                : 'Đăng Ký Người Mua Cảm Biến Mới'}
            </h3>
            <p className="text-xs text-teal-50 mt-0.5">
              Có thể gán thiết bị ngay bằng mã Serial, hoặc để sau
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="text-teal-50 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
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
              className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center"
            >
              <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Sensor Hardware Binding Block */}
          <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3">
            <div className="flex items-center space-x-2 text-xs font-extrabold text-teal-900 uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>{customerToEdit ? 'Gán Thêm Thiết Bị (Không Bắt Buộc)' : 'Gán Thiết Bị (Không Bắt Buộc)'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {serials.map((serial, index) => (
                <div key={index}>
                  <label
                    htmlFor={`cust-serial-${index + 1}`}
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    Mã Serial thiết bị {index + 1}
                  </label>
                  <input
                    ref={index === 0 ? serialInputRef : undefined}
                    id={`cust-serial-${index + 1}`}
                    type="text"
                    value={serial}
                    onChange={(e) => {
                      const value = e.target.value.toUpperCase();
                      setSerials((prev) => prev.map((s, i) => (i === index ? value : s)));
                    }}
                    placeholder="Vd: 8809 hoặc SN-INS-2026-8809"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600"
                  />
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-600">
              Nhập mã in trên thiết bị. Hệ thống chỉ nhận thiết bị đã xuất xưởng và chưa có chủ.
            </p>
          </div>

          {/* Row 1: Name and Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust-fullname" className="block text-xs font-bold text-slate-700 mb-1">
                Họ và Tên Người Mua Hàng <span className="text-rose-600">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="cust-fullname"
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Nguyễn Văn A"
                required
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-phone" className="block text-xs font-bold text-slate-700 mb-1">
                Số Điện Thoại <span className="text-rose-600">*</span>
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="0912 345 678"
                required
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 font-mono focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          {/* Row 2: Email, Age, Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cust-email" className="block text-xs font-bold text-slate-700 mb-1">
                Email
              </label>
              <input
                id="cust-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="buyer@example.com"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-age" className="block text-xs font-bold text-slate-700 mb-1">
                Tuổi
              </label>
              <input
                id="cust-age"
                type="number"
                min="5"
                max="100"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 font-mono tabular-nums focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-gender" className="block text-xs font-bold text-slate-700 mb-1">
                Giới tính
              </label>
              <select
                id="cust-gender"
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-teal-600"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>
          </div>

          {/* Row 3: Anthropometrics */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Thông Số Cỡ Giày & Thể Trạng
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cust-shoesize" className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-teal-600 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="cust-height" className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-teal-600 tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="cust-weight" className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                  className="w-full px-2.5 py-1.5 text-sm font-mono font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-teal-600 tabular-nums"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Chỉ Số BMI
                </span>
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-mono font-bold text-slate-900 tabular-nums">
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
            <label htmlFor="cust-address" className="block text-xs font-bold text-slate-700 mb-1">
              Địa Chỉ Giao Nhận Cảm Biến
            </label>
            <input
              id="cust-address"
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Số nhà, đường, quận, thành phố"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-teal-600"
            />
          </div>

          {/* Row 5: Medical Notes */}
          <div>
            <label htmlFor="cust-notes" className="block text-xs font-bold text-slate-700 mb-1.5">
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
                        ? 'bg-teal-50 text-teal-800 border-teal-300 font-semibold'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                    }`}
                  >
                    {isIncluded ? (
                      <Check className="w-3 h-3 mr-1 text-teal-700" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3 h-3 mr-1 text-slate-500" aria-hidden="true" />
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
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-teal-600 leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer min-h-[40px]"
            >
              Hủy Bỏ
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-xl transition cursor-pointer disabled:opacity-50 shadow-sm min-h-[40px]"
            >
              <Save className="w-4 h-4 mr-2" aria-hidden="true" />
              {loading
                ? 'Đang Lưu...'
                : customerToEdit
                ? 'Lưu Cập Nhật'
                : 'Tạo Hồ Sơ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
