import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, ROLES } from '../../context/AuthContext';
import {
  X,
  AlertCircle,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Lock,
  Phone,
  Mail,
  User,
} from 'lucide-react';

export const AuthModal = ({ isOpen, onClose, initialTab = 'LOGIN' }) => {
  const navigate = useNavigate();
  const { login, register, loading } = useAuth();

  const [activeTab, setActiveTab] = useState(initialTab); // 'LOGIN' | 'REGISTER'

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Field touched states for inline validation
  const [touched, setTouched] = useState({});

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loginInputRef = useRef(null);
  const regInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setErrorMsg('');
      setSuccessMsg('');
      setTouched({});
      setTimeout(() => {
        if (initialTab === 'LOGIN') {
          loginInputRef.current?.focus();
        } else {
          regInputRef.current?.focus();
        }
      }, 100);
    }
  }, [isOpen, initialTab]);

  // Validation Logic
  const contactValidation = useMemo(() => {
    const clean = regContact.trim();
    if (!clean) return { valid: false, message: 'Vui lòng nhập Số điện thoại hoặc Email.' };

    const phoneRegex = /^0\d{9}$/;
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (phoneRegex.test(clean)) {
      return { valid: true, type: 'PHONE', label: 'Số điện thoại hợp lệ (10 số)' };
    }
    if (emailRegex.test(clean)) {
      return { valid: true, type: 'EMAIL', label: 'Email hợp lệ' };
    }

    if (/^\d+$/.test(clean)) {
      return {
        valid: false,
        message: 'Số điện thoại phải có đúng 10 chữ số và bắt đầu bằng số 0 (ví dụ: 0912345678).',
      };
    }
    if (clean.includes('@')) {
      return { valid: false, message: 'Địa chỉ Email chưa đúng định dạng (ví dụ: name@example.com).' };
    }
    return {
      valid: false,
      message: 'Vui lòng nhập Số điện thoại (10 chữ số) hoặc Email hợp lệ.',
    };
  }, [regContact]);

  const passwordEvaluation = useMemo(() => {
    const pwd = regPassword;
    const hasLength = pwd.length >= 8;
    const hasUpper = /[A-Z]/.test(pwd);
    const hasLower = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

    let score = 0;
    if (hasLength) score++;
    if (hasUpper && hasLower) score++;
    if (hasNumber) score++;
    if (hasSpecial || pwd.length >= 12) score++;

    const isValid = hasLength && hasUpper && hasLower && hasNumber;

    return {
      hasLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      score, // 0 to 4
      isValid,
    };
  }, [regPassword]);

  const usernameValidation = useMemo(() => {
    const clean = regUsername.trim();
    if (!clean) return { valid: false, message: 'Vui lòng nhập tên đăng nhập.' };
    if (clean.length < 8) return { valid: false, message: 'Tên đăng nhập phải có tối thiểu 8 ký tự.' };
    if (!/^[a-zA-Z0-9_.-]+$/.test(clean)) {
      return { valid: false, message: 'Tên đăng nhập không được chứa khoảng trắng hoặc ký tự đặc biệt.' };
    }
    return { valid: true };
  }, [regUsername]);

  const fullNameValidation = useMemo(() => {
    const clean = regFullName.trim();
    if (!clean) return { valid: false, message: 'Vui lòng nhập họ và tên.' };
    if (clean.length < 2) return { valid: false, message: 'Họ và tên quá ngắn.' };
    if (/^\d+$/.test(clean)) return { valid: false, message: 'Họ và tên không hợp lệ.' };
    return { valid: true };
  }, [regFullName]);

  const confirmPasswordValidation = useMemo(() => {
    if (!regConfirmPassword) return { valid: false, message: 'Vui lòng xác nhận lại mật khẩu.' };
    if (regPassword !== regConfirmPassword) {
      return { valid: false, message: 'Mật khẩu xác nhận không trùng khớp.' };
    }
    return { valid: true };
  }, [regPassword, regConfirmPassword]);

  if (!isOpen) return null;

  const handleRouteAfterAuth = (user) => {
    onClose();
    if (user?.role === ROLES.CUSTOMER) {
      navigate('/my-profile', { replace: true });
    } else {
      navigate('/patients', { replace: true });
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginUsername.trim()) {
      setErrorMsg('Vui lòng nhập tên tài khoản hoặc email.');
      return;
    }

    if (loginPassword.length < 8) {
      setErrorMsg('Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }

    const result = await login(loginUsername.trim(), loginPassword);
    if (result.success) {
      handleRouteAfterAuth(result.user);
    } else {
      setErrorMsg(result.error || 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.');
    }
  };

  const handleQuickLogin = async (username) => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoginUsername(username);
    setLoginPassword('password123');
    const result = await login(username, 'password123');
    if (result.success) {
      handleRouteAfterAuth(result.user);
    } else {
      setErrorMsg(result.error || 'Không thể đăng nhập thử nghiệm.');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    // Mark all fields touched
    setTouched({
      fullName: true,
      username: true,
      contact: true,
      password: true,
      confirmPassword: true,
    });

    if (!fullNameValidation.valid) {
      setErrorMsg(fullNameValidation.message);
      return;
    }

    if (!usernameValidation.valid) {
      setErrorMsg(usernameValidation.message);
      return;
    }

    if (!contactValidation.valid) {
      setErrorMsg(contactValidation.message);
      return;
    }

    if (!passwordEvaluation.isValid) {
      setErrorMsg('Mật khẩu chưa đạt tiêu chuẩn bảo mật (Tối thiểu 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số).');
      return;
    }

    if (!confirmPasswordValidation.valid) {
      setErrorMsg(confirmPasswordValidation.message);
      return;
    }

    const result = await register(
      regUsername.trim(),
      regPassword,
      regFullName.trim(),
      regContact.trim()
    );

    if (result.success) {
      setSuccessMsg('Đăng ký tài khoản thành công! Đang chuyển hướng...');
      setTimeout(() => {
        handleRouteAfterAuth(result.user);
      }, 700);
    } else {
      setErrorMsg(result.error || 'Đăng ký không thành công. Vui lòng kiểm tra lại thông tin.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md transition-all animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {/* Click outside backdrop */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      {/* Modal Card Content */}
      <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-slate-900 animate-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-teal-50/80 via-white to-sky-50/50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-sm shadow-teal-500/30">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-lg font-extrabold tracking-tight text-slate-900">
                {activeTab === 'LOGIN' ? 'Đăng Nhập Tài Khoản' : 'Đăng Ký Tài Khoản Mới'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
            aria-label="Đóng cửa sổ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Tab Switcher: Đăng Nhập vs Đăng Ký */}
        <div className="p-4 pb-0">
          <div
            className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80 text-xs font-bold"
            role="tablist"
            aria-label="Lựa chọn tác vụ tài khoản"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'LOGIN'}
              onClick={() => {
                setActiveTab('LOGIN');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'LOGIN'
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đăng Nhập</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'REGISTER'}
              onClick={() => {
                setActiveTab('REGISTER');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'REGISTER'
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đăng Ký Mới</span>
            </button>
          </div>
        </div>

        {/* Body Form */}
        <div className="p-6 pt-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Alerts */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed font-semibold">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed font-semibold">{successMsg}</span>
            </div>
          )}

          {/* TAB 1: ĐĂNG NHẬP */}
          {activeTab === 'LOGIN' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tên đăng nhập hoặc Email
                </label>
                <div className="relative">
                  <input
                    ref={loginInputRef}
                    type="text"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Ví dụ: patient_le hoặc admin"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-sm bg-slate-50/50"
                    required
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Mật khẩu</label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-sm bg-slate-50/50 font-mono"
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                    aria-label={showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-sm shadow-md shadow-teal-500/25 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <span>Đang xác thực bảo mật...</span>
                ) : (
                  <>
                    <span>Đăng Nhập Vào Hệ Thống</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>

              {/* Demo Accounts Quick Login */}
              <div className="pt-3 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2 text-center">
                  Tài khoản dùng thử nhanh
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('patient_le')}
                    disabled={loading}
                    className="p-2.5 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100/70 text-teal-800 font-semibold text-center transition cursor-pointer flex flex-col items-center"
                  >
                    <span className="font-extrabold text-[12px]">👤 Khách Hàng</span>
                    <span className="text-[10px] text-teal-700">patient_le</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickLogin('admin')}
                    disabled={loading}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-center transition cursor-pointer flex flex-col items-center"
                  >
                    <span className="font-extrabold text-[12px]">🛡️ Quản Trị Viên</span>
                    <span className="text-[10px] text-slate-600">admin</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: ĐĂNG KÝ TÀI KHOẢN MỚI */}
          {activeTab === 'REGISTER' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              {/* Họ và tên */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Họ và tên</label>
                <div className="relative">
                  <input
                    ref={regInputRef}
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    onBlur={() => setTouched((p) => ({ ...p, fullName: true }))}
                    placeholder="Ví dụ: Nguyễn Văn An"
                    className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-sm bg-slate-50/50 focus:outline-none focus:ring-2 ${
                      touched.fullName && !fullNameValidation.valid
                        ? 'border-rose-400 focus:ring-rose-400/30'
                        : 'border-slate-300 focus:ring-teal-500/30 focus:border-teal-600'
                    }`}
                    required
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
                {touched.fullName && !fullNameValidation.valid && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">
                    {fullNameValidation.message}
                  </p>
                )}
              </div>

              {/* Tên đăng nhập & SĐT/Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Tên đăng nhập */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tên đăng nhập (Tối thiểu 8 ký tự)
                  </label>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    onBlur={() => setTouched((p) => ({ ...p, username: true }))}
                    placeholder="Tối thiểu 8 ký tự (ví dụ: nguyenvanan)"
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm bg-slate-50/50 focus:outline-none focus:ring-2 ${
                      touched.username && !usernameValidation.valid
                        ? 'border-rose-400 focus:ring-rose-400/30'
                        : 'border-slate-300 focus:ring-teal-500/30 focus:border-teal-600'
                    }`}
                    required
                  />
                  {touched.username && !usernameValidation.valid && (
                    <p className="text-[11px] text-rose-600 mt-1 font-medium">
                      {usernameValidation.message}
                    </p>
                  )}
                </div>

                {/* SĐT hoặc Email (10 số hoặc email format) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SĐT (10 số) hoặc Email
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={regContact}
                      onChange={(e) => setRegContact(e.target.value)}
                      onBlur={() => setTouched((p) => ({ ...p, contact: true }))}
                      placeholder="0912345678 hoặc email@domain.com"
                      className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm bg-slate-50/50 focus:outline-none focus:ring-2 ${
                        touched.contact && !contactValidation.valid
                          ? 'border-rose-400 focus:ring-rose-400/30'
                          : 'border-slate-300 focus:ring-teal-500/30 focus:border-teal-600'
                      }`}
                      required
                    />
                    {regContact.includes('@') ? (
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    ) : (
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  {touched.contact && (
                    <p
                      className={`text-[11px] mt-1 font-medium ${
                        contactValidation.valid ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {contactValidation.valid ? `✓ ${contactValidation.label}` : contactValidation.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Mật khẩu mới với Password Strength Checklist & Bar */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                    placeholder="Tối thiểu 8 ký tự, có chữ hoa, thường & số"
                    className={`w-full pl-9 pr-10 py-2.5 rounded-xl border text-sm bg-slate-50/50 font-mono focus:outline-none focus:ring-2 ${
                      touched.password && !passwordEvaluation.isValid
                        ? 'border-amber-400 focus:ring-amber-400/30'
                        : 'border-slate-300 focus:ring-teal-500/30 focus:border-teal-600'
                    }`}
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                    aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Strength Meter Bar */}
                {regPassword && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-500">Độ mạnh mật khẩu:</span>
                      <span
                        className={
                          passwordEvaluation.score <= 1
                            ? 'text-rose-600'
                            : passwordEvaluation.score <= 2
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }
                      >
                        {passwordEvaluation.score <= 1
                          ? 'Yếu'
                          : passwordEvaluation.score <= 2
                          ? 'Trung bình'
                          : 'Mạnh'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1 h-1.5 w-full">
                      <div
                        className={`rounded-full transition-colors ${
                          passwordEvaluation.score >= 1 ? 'bg-rose-500' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`rounded-full transition-colors ${
                          passwordEvaluation.score >= 2 ? 'bg-amber-500' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`rounded-full transition-colors ${
                          passwordEvaluation.score >= 3 ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`rounded-full transition-colors ${
                          passwordEvaluation.score >= 4 ? 'bg-emerald-600' : 'bg-slate-200'
                        }`}
                      />
                    </div>

                    {/* Criteria checklist */}
                    <div className="grid grid-cols-2 gap-1 pt-1 text-[10px]">
                      <span
                        className={`flex items-center gap-1 ${
                          passwordEvaluation.hasLength ? 'text-emerald-700 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {passwordEvaluation.hasLength ? '✓' : '•'} Tối thiểu 8 ký tự
                      </span>
                      <span
                        className={`flex items-center gap-1 ${
                          passwordEvaluation.hasUpper ? 'text-emerald-700 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {passwordEvaluation.hasUpper ? '✓' : '•'} Ít nhất 1 chữ hoa (A-Z)
                      </span>
                      <span
                        className={`flex items-center gap-1 ${
                          passwordEvaluation.hasLower ? 'text-emerald-700 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {passwordEvaluation.hasLower ? '✓' : '•'} Ít nhất 1 chữ thường (a-z)
                      </span>
                      <span
                        className={`flex items-center gap-1 ${
                          passwordEvaluation.hasNumber ? 'text-emerald-700 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {passwordEvaluation.hasNumber ? '✓' : '•'} Ít nhất 1 chữ số (0-9)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Xác nhận mật khẩu */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Xác nhận mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    onBlur={() => setTouched((p) => ({ ...p, confirmPassword: true }))}
                    placeholder="Nhập lại chính xác mật khẩu trên"
                    className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-sm bg-slate-50/50 font-mono focus:outline-none focus:ring-2 ${
                      touched.confirmPassword && !confirmPasswordValidation.valid
                        ? 'border-rose-400 focus:ring-rose-400/30'
                        : 'border-slate-300 focus:ring-teal-500/30 focus:border-teal-600'
                    }`}
                    required
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
                {touched.confirmPassword && !confirmPasswordValidation.valid && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">
                    {confirmPasswordValidation.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-sm shadow-md shadow-teal-500/25 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <span>Đang khởi tạo tài khoản...</span>
                ) : (
                  <>
                    <span>Tạo Tài Khoản Khách Hàng</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Bảo mật thông tin người dùng</span>
          <span>Hỗ trợ 24/7: 1900-8800</span>
        </div>
      </div>
    </div>
  );
};
