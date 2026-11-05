import React, { useState, useEffect, useRef } from 'react';
import { X, Save, AlertCircle, Plus, Check } from 'lucide-react';
import { customerApi } from '../../api/customerApi';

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
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const nameInputRef = useRef(null);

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
    if (num < 18.5) return { text: 'Thiếu cân', color: 'text-sky-700 bg-sky-50 border-sky-200' };
    if (num <= 24.9) return { text: 'Bình thường', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    if (num <= 29.9) return { text: 'Thừa cân', color: 'text-amber-700 bg-amber-50 border-amber-200' };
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
      setError('Họ và tên bệnh nhân không được để trống.');
      return;
    }
    if (!formData.phoneNumber.trim()) {
      setError('Số điện thoại liên hệ là bắt buộc.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      let saved;
      if (customerToEdit && customerToEdit.id) {
        saved = await customerApi.updateCustomer(customerToEdit.id, formData);
      } else {
        saved = await customerApi.createCustomer(formData);
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      console.error('Lỗi khi lưu bệnh nhân:', err);
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Không thể kết nối đến cơ sở dữ liệu y tế. Vui lòng kiểm tra lại máy chủ Backend.';
      setError(`Không thể lưu hồ sơ bệnh nhân: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 id="customer-modal-title" className="text-base font-bold text-slate-900">
              {customerToEdit ? 'Chỉnh Sửa Hồ Sơ Bệnh Nhân' : 'Tạo Mới Hồ Sơ Bệnh Nhân'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Thông tin nhân khẩu học và nhân trắc học bàn chân
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="text-slate-500 hover:text-slate-800 p-2 rounded-lg hover:bg-slate-200/60 transition min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center"
            >
              <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Name and Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
                Họ và Tên Bệnh Nhân <span className="text-rose-600">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="cust-fullname"
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Nguyễn Văn A"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
              />
            </div>

            <div>
              <label htmlFor="cust-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Số Điện Thoại <span className="text-rose-600">*</span>
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="0912 345 678"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 font-mono"
              />
            </div>
          </div>

          {/* Row 2: Email, Age, Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cust-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email
              </label>
              <input
                id="cust-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="patient@example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
              />
            </div>

            <div>
              <label htmlFor="cust-age" className="block text-xs font-semibold text-slate-700 mb-1">
                Tuổi
              </label>
              <input
                id="cust-age"
                type="number"
                min="5"
                max="100"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="cust-gender" className="block text-xs font-semibold text-slate-700 mb-1">
                Giới tính
              </label>
              <select
                id="cust-gender"
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 bg-white"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>
          </div>

          {/* Row 3: Anthropometrics (Shoe Size EU, Weight kg, Height cm, Live BMI) */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Thông Số Nhân Trắc Học & Bàn Chân
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cust-shoesize" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Cỡ Giày EU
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
                  className="w-full px-2.5 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-600 tabular-nums"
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
                  className="w-full px-2.5 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-600 tabular-nums"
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
                  className="w-full px-2.5 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-cyan-600 tabular-nums"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Chỉ Số BMI
                </span>
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 tabular-nums">
                  <span>{bmi}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${getBmiLabel(bmi).color}`}
                  >
                    {getBmiLabel(bmi).text}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 4: Address */}
          <div>
            <label htmlFor="cust-address" className="block text-xs font-semibold text-slate-700 mb-1">
              Địa Chỉ
            </label>
            <input
              id="cust-address"
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Số nhà, đường, quận, thành phố"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600"
            />
          </div>

          {/* Row 5: Medical Notes & Fast Condition Pills */}
          <div>
            <label htmlFor="cust-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tiền Sử Bệnh Lý & Triệu Chứng Bàn Chân
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Gợi ý bệnh lý phổ biến">
              {COMMON_CONDITIONS.map((cond) => {
                const isIncluded = formData.medicalNotes.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    aria-pressed={isIncluded}
                    onClick={() => handleAddCondition(cond)}
                    className={`text-[11px] px-2.5 py-1 rounded-full border flex items-center transition ${
                      isIncluded
                        ? 'bg-cyan-50 text-cyan-800 border-cyan-300 font-semibold'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    }`}
                  >
                    {isIncluded ? (
                      <Check className="w-3 h-3 mr-1 text-cyan-700" aria-hidden="true" />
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
              rows="3"
              value={formData.medicalNotes}
              onChange={(e) => setFormData({ ...formData, medicalNotes: e.target.value })}
              placeholder="Ghi chú lâm sàng, triệu chứng đau khi đi bộ, kết quả chụp X-quang hoặc chỉ định vòm lót..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 leading-relaxed"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition min-h-[40px]"
            >
              Hủy Bỏ
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg transition disabled:opacity-50 shadow-xs min-h-[40px]"
            >
              <Save className="w-4 h-4 mr-2" aria-hidden="true" />
              {loading ? 'Đang Lưu...' : customerToEdit ? 'Cập Nhật Hồ Sơ' : 'Lưu Hồ Sơ Mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
