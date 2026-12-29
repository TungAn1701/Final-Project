import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, ROLES } from '../../context/AuthContext';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Cpu,
  Footprints,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  QrCode,
} from 'lucide-react';

export const Login = () => {
  const navigate = useNavigate();
  const { login, registerPatient, loading } = useAuth();

  const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' | 'ACTIVATE'

  // Unified Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Customer Account Activation state
  const [patientIdentifier, setPatientIdentifier] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const usernameInputRef = useRef(null);
  const activateInputRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (authMode === 'LOGIN') {
        usernameInputRef.current?.focus();
      } else {
        activateInputRef.current?.focus();
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [authMode]);

  const routeByUserRole = (resolvedUser) => {
    const isCustomerRole = resolvedUser?.role === ROLES.CUSTOMER;
    const targetPath = isCustomerRole ? '/my-profile' : '/patients';
    navigate(targetPath, { replace: true });
  };

  const handleSubmitLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim()) {
      setErrorMsg('Vui lòng nhập tên tài khoản để đăng nhập.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }

    const result = await login(username.trim(), password);
    if (result.success) {
      routeByUserRole(result.user);
    } else {
      setErrorMsg(result.error || 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.');
    }
  };

  const handleQuickLogin = async (demoUsername) => {
    setErrorMsg('');
    setUsername(demoUsername);
    setPassword('password123');
    const result = await login(demoUsername, 'password123');
    if (result.success) {
      routeByUserRole(result.user);
    } else {
      setErrorMsg(result.error || 'Không thể đăng nhập nhanh.');
    }
  };

  const handleActivateCustomer = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!patientIdentifier.trim()) {
      setErrorMsg('Vui lòng nhập Số điện thoại hoặc Mã khách hàng đã mua cảm biến.');
      return;
    }

    if (regUsername.trim().length < 3) {
      setErrorMsg('Tên đăng nhập phải có ít nhất 3 ký tự.');
      return;
    }

    if (regPassword.length < 8) {
      setErrorMsg('Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    const result = await registerPatient(
      patientIdentifier.trim(),
      regUsername.trim(),
      regPassword
    );
    if (result.success) {
      navigate('/my-profile', { replace: true });
    } else {
      setErrorMsg(result.error || 'Kích hoạt tài khoản không thành công.');
    }
  };

  return (
    <div className="min-h-dvh w-full bg-gradient-to-br from-teal-50/70 via-white to-sky-50/70 text-slate-900 flex flex-col lg:flex-row overflow-x-hidden relative">
      {/* LEFT PANEL: FRESH DAYLIGHT BENTO SHOWCASE */}
      <div className="lg:w-7/12 relative z-10 flex flex-col justify-between p-6 sm:p-10 lg:p-12 border-b lg:border-b-0 lg:border-r border-teal-100">
        {/* Top Brand Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-md shadow-teal-500/20">
              <Footprints className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900 block">
                Smart Orthotic Insole
              </span>
              <p className="text-xs text-slate-500">
                Hệ Thống Cảm Biến Áp Lực Bàn Chân & Thiết Kế Lót Giày Cá Nhân
              </p>
            </div>
          </div>
        </div>

        {/* Center Hero + Bento Grid */}
        <div className="my-8 lg:my-auto space-y-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-100/80 text-teal-800 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Đo & Trích Xuất Thông Số Bàn Chân Thông Minh</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Chọn thiết bị cảm biến của bạn. Quét & lấy thông số lót giày chỉ với 1 chạm.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Thiết bị cảm biến được gắn sẵn trong tài khoản ngay khi mua hàng. Chọn thiết bị theo mã rút gọn{' '}
              <strong className="text-teal-700 font-mono">#8801</strong>, bấm quét để phân tích 6 vùng áp lực bàn chân và nạp thêm lượt dễ dàng qua mã QR.
            </p>
          </div>

          {/* BENTO BOX GRID: 3 WORKFLOW TILES + LIVE 6-SENSOR PREVIEW */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-3">
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Thiết Bị Cấp Sẵn
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Tự động liên kết thiết bị đã mua vào tài khoản, chọn nhanh theo 4 số cuối (<span className="font-mono font-bold text-teal-700">#8801</span>).
                  </p>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-3">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Ví Lượt Quét Chung
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Hiển thị rõ số lần có thể quét, mua thêm lượt tự động bằng mã QR thanh toán.
                  </p>
                </div>
              </div>

              <div className="sm:col-span-2 glass-card rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-extrabold text-slate-900">
                    Bản Đồ Áp Lực 2D & Cấu Hình Lót Giày Cá Nhân Hóa
                  </div>
                  <p className="text-xs text-slate-600">
                    Trích xuất tình trạng vòm chân, độ cao đệm nâng vòm (mm) & độ cứng vật liệu lót giày.
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
                  <Footprints className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Right 5 cols: Bright 6-Point Foot Preview */}
            <div className="md:col-span-5 glass-card rounded-2xl p-4 flex flex-col justify-between bg-gradient-to-b from-white to-teal-50/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  Mô Phỏng 6 Vùng Áp Lực
                </span>
                <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-mono text-[10px] font-bold">
                  #8801
                </span>
              </div>

              <div className="my-2 flex items-center justify-between gap-3">
                <svg
                  viewBox="0 0 200 360"
                  className="w-24 h-36 shrink-0"
                  role="img"
                  aria-label="Mô phỏng 6 điểm cảm biến áp lực bàn chân sơ đồ 1-3-1-1 Tam giác"
                >
                  <path
                    d="M 94 18 C 122 18, 146 38, 152 72 C 158 106, 156 140, 150 176 C 145 212, 141 250, 134 286 C 128 320, 117 342, 99 342 C 81 342, 69 322, 64 290 C 59 258, 64 226, 62 192 C 60 160, 48 134, 48 104 C 48 64, 65 18, 94 18 Z"
                    fill="#FFFFFF"
                    stroke="#94A3B8"
                    strokeWidth="3.2"
                  />
                  {/* Sơ đồ 1-3-1-1 Tam giác (p2-p3-p4 tam giác vòm + p5 rìa ngoài) */}
                  <polygon
                    points="75,162 104,206 75,248"
                    fill="rgba(16,185,129,0.12)"
                    stroke="#0D9488"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <line
                    x1="104"
                    y1="206"
                    x2="136"
                    y2="206"
                    stroke="#0D9488"
                    strokeWidth="1.8"
                    strokeDasharray="3 3"
                  />
                  {/* p1: MT1 vuông RP-S40-ST */}
                  <rect x="54" y="90" width="36" height="36" rx="6" fill="#F59E0B" />
                  {/* p2, p3, p4: cụm 3 cảm biến vòm tròn RP-C18.4-ST */}
                  <circle cx="75" cy="162" r="13" fill="#10B981" />
                  <circle cx="104" cy="206" r="13" fill="#10B981" />
                  <circle cx="75" cy="248" r="13" fill="#10B981" />
                  {/* p5: Rìa ngoài tròn RP-C18.4-ST */}
                  <circle cx="136" cy="206" r="13" fill="#0EA5E9" />
                  {/* p0: Gót chân vuông RP-S40-ST */}
                  <rect x="81" y="279" width="38" height="38" rx="6" fill="#F43F5E" />
                </svg>

                <div className="flex-1 space-y-1.5 text-[11px]">
                  <div className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-500">Gót chân</span>
                    <span className="text-rose-600 font-mono font-bold">280 kPa</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-500">Vòm trong</span>
                    <span className="text-emerald-600 font-mono font-bold">98 kPa</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-500">Chỉ số vòm</span>
                    <span className="text-teal-700 font-mono font-bold">0.28</span>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-200/70 pt-2">
                <span>Đệm nâng vòm:</span>
                <span className="text-teal-700 font-mono font-bold">18.5mm • TPU 92A</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-teal-100 flex items-center justify-between text-xs text-slate-500">
          <span>Smart Orthotic Insole Platform</span>
          <span>Cảm biến áp lực bàn chân 6 điểm</span>
        </div>
      </div>

      {/* RIGHT PANEL: BRIGHT UNIFIED LOGIN CARD */}
      <div className="lg:w-5/12 relative z-10 flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md glass-panel rounded-3xl overflow-hidden">
          {/* Card Top Header */}
          <div className="px-6 sm:px-8 pt-7 pb-5 bg-gradient-to-b from-teal-50/60 to-white border-b border-slate-100">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {authMode === 'LOGIN' ? 'Đăng Nhập Tài Khoản' : 'Kích Hoạt Hồ Sơ Mua Hàng'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {authMode === 'LOGIN'
                ? 'Đăng nhập để đo thông số bàn chân hoặc quản lý hệ thống.'
                : 'Dành cho khách hàng mới mua cảm biến kích hoạt tài khoản bằng SĐT.'}
            </p>

            {/* Mode Switcher Tabs */}
            <div
              className="grid grid-cols-2 p-1 mt-5 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold"
              role="tablist"
              aria-label="Chế độ xác thực tài khoản"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'LOGIN'}
                onClick={() => {
                  setAuthMode('LOGIN');
                  setErrorMsg('');
                }}
                className={`py-2.5 rounded-lg transition cursor-pointer ${
                  authMode === 'LOGIN'
                    ? 'bg-white text-teal-800 font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'ACTIVATE'}
                onClick={() => {
                  setAuthMode('ACTIVATE');
                  setErrorMsg('');
                }}
                className={`py-2.5 rounded-lg transition cursor-pointer ${
                  authMode === 'ACTIVATE'
                    ? 'bg-white text-teal-800 font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kích hoạt tài khoản
              </button>
            </div>
          </div>

          {/* Card Form Body */}
          <div className="p-6 sm:p-8 bg-white">
            {errorMsg && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start"
              >
                <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {authMode === 'LOGIN' ? (
              <>
                <form className="space-y-4" onSubmit={handleSubmitLogin} noValidate>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-bold text-slate-800 mb-1.5"
                    >
                      Tên đăng nhập
                    </label>
                    <input
                      ref={usernameInputRef}
                      id="login-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      placeholder="Nhập tên tài khoản của bạn..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-bold text-slate-800"
                      >
                        Mật khẩu
                      </label>
                      <span className="text-[11px] text-slate-400">Tối thiểu 8 ký tự</span>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-11 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md shadow-teal-600/20 transition cursor-pointer disabled:opacity-50 min-h-[46px] mt-2"
                  >
                    <span>{loading ? 'Đang đăng nhập...' : 'Đăng Nhập'}</span>
                    {!loading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </form>

                {/* Instant Demo Login Section */}
                <div className="mt-6 pt-5 border-t border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                    <span>Đăng Nhập Nhanh Kiểm Thử</span>
                    <span className="font-mono text-[10px] text-teal-700">MK: password123</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('patient_le')}
                      className="p-3 rounded-xl border border-emerald-200 hover:border-emerald-500 bg-emerald-50/50 hover:bg-emerald-50 text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900 group-hover:text-emerald-800">
                          Tài Khoản Khách
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          KHÁCH
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 mt-1">
                        user: <strong className="text-slate-900">patient_le</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Chọn thiết bị #8801/#8905 & Quét
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('admin')}
                      className="p-3 rounded-xl border border-slate-200 hover:border-teal-500 bg-slate-50 hover:bg-teal-50/50 text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900 group-hover:text-teal-800">
                          Tài Khoản Admin
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">
                          ADMIN
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 mt-1">
                        user: <strong className="text-slate-900">admin</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Quản lý người mua & thiết bị
                      </div>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Customer Account Activation Form */
              <form className="space-y-3.5" onSubmit={handleActivateCustomer} noValidate>
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-slate-700 leading-relaxed flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Nhập <strong>Số điện thoại</strong> khi mua cảm biến để tạo tài khoản đo và lưu thông số bàn chân.
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="activate-identifier"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Số điện thoại mua hàng
                  </label>
                  <input
                    ref={activateInputRef}
                    id="activate-identifier"
                    type="text"
                    value={patientIdentifier}
                    onChange={(e) => setPatientIdentifier(e.target.value)}
                    required
                    placeholder="VD: 0988 765 432"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="activate-username"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Tạo tên đăng nhập
                  </label>
                  <input
                    id="activate-username"
                    type="text"
                    autoComplete="username"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    required
                    placeholder="VD: khachhang_thuha"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="activate-password"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Mật khẩu mới
                    </label>
                    <span className="text-[11px] text-slate-400">Tối thiểu 8 ký tự</span>
                  </div>
                  <div className="relative">
                    <input
                      id="activate-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      placeholder="Ít nhất 8 ký tự"
                      className="w-full pl-3.5 pr-11 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="activate-confirm-password"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Xác nhận mật khẩu
                  </label>
                  <input
                    id="activate-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    required
                    placeholder="Nhập lại mật khẩu"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50/60 focus:bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center py-3 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md transition cursor-pointer disabled:opacity-50 min-h-[46px] mt-2"
                >
                  {loading ? 'Đang kích hoạt...' : 'Kích Hoạt & Đăng Nhập'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
