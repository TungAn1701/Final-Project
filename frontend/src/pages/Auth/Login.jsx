import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, ROLES } from '../../context/AuthContext';
import {
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Cpu,
  KeyRound,
  Footprints,
  Lock,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Radio,
} from 'lucide-react';

export const Login = () => {
  const navigate = useNavigate();
  const { login, registerPatient, loading, gatewayStatus } = useAuth();

  const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' | 'ACTIVATE'

  // Unified Login form state (no role selection needed)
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
    <div className="min-h-dvh w-full bg-[#0F172A] text-[#F8FAFC] flex flex-col lg:flex-row overflow-x-hidden relative">
      {/* Ambient IoT Telemetry Glows */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-36 -left-24 w-[34rem] h-[34rem] rounded-full bg-[#22C55E]/[0.07] blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[32rem] h-[32rem] rounded-full bg-[#38BDF8]/[0.06] blur-3xl" />
      </div>

      {/* LEFT PANEL: BENTO BOX SHOWCASE OF HARDWARE SENSOR & ONE-TIME CODE VERIFICATION */}
      <div className="lg:w-7/12 relative z-10 flex flex-col justify-between p-6 sm:p-10 lg:p-12 border-b lg:border-b-0 lg:border-r border-white/10">
        {/* Top Brand Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center shadow-[0_0_20px_rgba(34,197,94,0.2)]">
              <Cpu className="w-5 h-5 text-[#22C55E]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-base font-bold tracking-tight text-[#F8FAFC]">
                  INSOLE<span className="text-[#22C55E]">.VERIFY</span>
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded bg-[#272F42] text-[#22C55E] border border-[#22C55E]/30">
                  IOT TELEMETRY
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Hệ Thống Cảm Biến Áp Lực Bàn Chân & Xác Thực Mã Đo 1 Lần
              </p>
            </div>
          </div>

          <div className="hidden sm:inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#1B2336] border border-white/10 text-xs">
            <Radio
              className={`w-3.5 h-3.5 ${
                gatewayStatus === 'UP' ? 'text-[#22C55E]' : 'text-[#38BDF8]'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] text-[#F8FAFC]">
              {gatewayStatus === 'UP' ? 'GATEWAY: ONLINE' : 'VERIFY ENGINE: READY'}
            </span>
          </div>
        </div>

        {/* Center Hero + Bento Grid */}
        <div className="my-8 lg:my-auto space-y-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E] text-xs font-mono font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>2-PHASE HARDWARE & ONE-TIME TOKEN VERIFICATION</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-[#F8FAFC] tracking-tight leading-tight font-mono">
              Mua cảm biến định danh riêng. Đo & trích xuất thông số bằng mã 1 lần.
            </h1>

            <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
              Mỗi bộ cảm biến bán ra mang mã phần cứng{' '}
              <span className="font-mono text-[#F8FAFC] font-semibold">SN-INS-2026-XXXX</span>. Người mua nhập{' '}
              <span className="font-mono text-[#22C55E] font-semibold">Mã Lượt Đo 1 Lần (MEAS-XXXX)</span> được cấp để mở khóa phiên thu thập 6 điểm FSR 50Hz và nhận thông số lót giày.
            </p>
          </div>

          {/* BENTO BOX GRID: 3 WORKFLOW TILES + LIVE 6-SENSOR TELEMETRY MINI-PREVIEW */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Left 7 cols: 3-Step Bento Stack */}
            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="glass-card bento-animate rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono font-bold text-[#38BDF8]">
                    01 // SENSOR_ID
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
                    <Cpu className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC] font-mono">
                    Định Danh Cảm Biến Mua
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    Gắn mã <span className="font-mono text-[#F8FAFC]">SN-INS-2026</span> độc quyền với hồ sơ khách mua hàng.
                  </p>
                </div>
              </div>

              <div className="glass-card bento-animate rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono font-bold text-[#22C55E]">
                    02 // ONE_TIME_CODE
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E]">
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F8FAFC] font-mono">
                    Mã Lượt Đo Dùng 1 Lần
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    Mỗi mã <span className="font-mono text-[#22C55E]">MEAS-XXXX</span> chỉ sử dụng đúng 1 lần (1/1 lượt).
                  </p>
                </div>
              </div>

              <div className="sm:col-span-2 glass-card bento-animate rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-mono font-bold text-[#22C55E]">
                    03 // ORTHOTIC_CAD_EXTRACTION
                  </span>
                  <div className="text-sm font-bold text-[#F8FAFC] font-mono">
                    Trích Xuất Bản Đồ Nhiệt 2D & Cấu Hình Lót Giày Cá Nhân Hóa
                  </div>
                  <p className="text-xs text-[#94A3B8]">
                    Tự động tính Chỉ số vòm (Arch Index), Độ cao vòm lót (mm) & Độ cứng vật liệu TPU Shore.
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E] shrink-0">
                  <Footprints className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Right 5 cols: Live 6-Point FSR Sensor Array Bento Tile */}
            <div className="md:col-span-5 glass-card rounded-2xl p-4 flex flex-col justify-between border border-[#22C55E]/25">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#22C55E] block font-bold">
                    6-POINT FSR ARRAY (50HZ)
                  </span>
                  <span className="text-xs font-bold text-[#F8FAFC] font-mono">
                    SN-INS-2026-8801
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 font-mono text-[10px] font-bold">
                  1-2-2-1
                </span>
              </div>

              <div className="my-2 flex items-center justify-between gap-3">
                {/* Mini SVG Plantar Foot */}
                <svg
                  viewBox="0 0 120 200"
                  className="w-24 h-36 shrink-0"
                  role="img"
                  aria-label="Mô phỏng 6 điểm cảm biến áp lực bàn chân"
                >
                  <path
                    d="M 60 12 C 80 12, 92 28, 92 52 C 92 74, 88 94, 86 112 C 84 134, 81 152, 77 168 C 74 184, 68 192, 60 192 C 52 192, 46 184, 43 168 C 40 148, 35 126, 37 104 C 38 80, 32 54, 41 28 C 46 16, 54 12, 60 12 Z"
                    fill="#0F172A"
                    stroke="#475569"
                    strokeWidth="2"
                  />
                  {/* P1 Forefoot */}
                  <circle cx="59" cy="44" r="10" fill="#F59E0B" fillOpacity="0.85" />
                  {/* P2 & P3 Metatarsals */}
                  <circle cx="42" cy="78" r="9" fill="#22C55E" fillOpacity="0.85" />
                  <circle cx="78" cy="82" r="9" fill="#38BDF8" fillOpacity="0.85" />
                  {/* P4 & P5 Midfoot Arch */}
                  <circle cx="43" cy="122" r="8.5" fill="#22C55E" fillOpacity="0.9" />
                  <circle cx="77" cy="122" r="8.5" fill="#38BDF8" fillOpacity="0.75" />
                  {/* P0 Heel */}
                  <circle cx="60" cy="168" r="12" fill="#EF4444" fillOpacity="0.9" />
                </svg>

                {/* Live Telemetry Readout */}
                <div className="flex-1 space-y-1.5 font-mono text-[11px]">
                  <div className="p-2 rounded-lg bg-[#0F172A]/90 border border-white/10 flex items-center justify-between">
                    <span className="text-[#94A3B8]">P0 (Gót)</span>
                    <span className="text-[#EF4444] font-bold">280 kPa</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0F172A]/90 border border-white/10 flex items-center justify-between">
                    <span className="text-[#94A3B8]">P4 (Vòm)</span>
                    <span className="text-[#22C55E] font-bold">98 kPa</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0F172A]/90 border border-white/10 flex items-center justify-between">
                    <span className="text-[#94A3B8]">Arch Index</span>
                    <span className="text-[#38BDF8] font-bold">0.28 AI</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] font-mono text-[#94A3B8] flex items-center justify-between border-t border-white/10 pt-2">
                <span>Vòm lót khuyến nghị:</span>
                <span className="text-[#22C55E] font-bold">18.5mm • TPU 92A</span>
              </div>
            </div>
          </div>
        </div>

        {/* Security Footer */}
        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <div className="flex items-center space-x-2">
            <Lock className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
            <span>SHA-256 Token Digest • Chống dùng trùng mã (Atomic 1/1 Lock)</span>
          </div>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            DESIGN SYSTEM // DARK IOT GLASSMORPHISM
          </span>
        </div>
      </div>

      {/* RIGHT PANEL: UNIFIED LOGIN TERMINAL (NO ROLE PICKER - AUTO ROUTE ADMIN VS CUSTOMER) */}
      <div className="lg:w-5/12 relative z-10 flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md glass-panel rounded-3xl overflow-hidden border border-white/15">
          {/* Card Top Header */}
          <div className="px-6 sm:px-8 pt-7 pb-5 bg-[#0F172A]/60 border-b border-white/10">
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 text-[11px] font-mono font-bold uppercase tracking-wider mb-2.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CỔNG ĐĂNG NHẬP HỢP NHẤT</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] tracking-tight font-mono">
              {authMode === 'LOGIN' ? 'Đăng Nhập Hệ Thống' : 'Kích Hoạt Hồ Sơ Mua Hàng'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
              {authMode === 'LOGIN'
                ? 'Không cần chọn vai trò — hệ thống tự động nhận diện tài khoản Admin hoặc Khách hàng.'
                : 'Dành cho khách hàng mới mua cảm biến kích hoạt tài khoản bằng SĐT hoặc Mã khách hàng.'}
            </p>

            {/* Mode Switcher Tabs */}
            <div
              className="grid grid-cols-2 p-1 mt-5 bg-[#0F172A] rounded-xl border border-white/10 text-xs font-semibold"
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
                className={`py-2.5 rounded-lg transition cursor-pointer font-mono ${
                  authMode === 'LOGIN'
                    ? 'bg-[#22C55E] text-[#0F172A] font-bold shadow-[0_0_15px_rgba(34,197,94,0.3)]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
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
                className={`py-2.5 rounded-lg transition cursor-pointer font-mono ${
                  authMode === 'ACTIVATE'
                    ? 'bg-[#22C55E] text-[#0F172A] font-bold shadow-[0_0_15px_rgba(34,197,94,0.3)]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Kích hoạt tài khoản
              </button>
            </div>
          </div>

          {/* Card Form Body */}
          <div className="p-6 sm:p-8">
            {errorMsg && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-5 p-3.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FCA5A5] text-xs flex items-start"
              >
                <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-[#EF4444] mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {authMode === 'LOGIN' ? (
              <>
                <form className="space-y-4" onSubmit={handleSubmitLogin} noValidate>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-bold text-[#F8FAFC] mb-1.5 font-mono"
                    >
                      Tài khoản đăng nhập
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
                      placeholder="Nhập tài khoản Admin hoặc Khách hàng..."
                      className="w-full px-3.5 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 font-mono focus:outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/30 transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-bold text-[#F8FAFC] font-mono"
                      >
                        Mật khẩu
                      </label>
                      <span className="text-[11px] text-[#94A3B8]">Tối thiểu 8 ký tự</span>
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
                        className="w-full pl-3.5 pr-11 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/30 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#94A3B8] hover:text-[#F8FAFC] rounded-lg transition cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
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
                    className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-sm font-bold font-mono text-[#0F172A] bg-[#22C55E] hover:bg-[#16A34A] shadow-[0_0_25px_rgba(34,197,94,0.35)] transition cursor-pointer disabled:opacity-50 min-h-[46px] mt-2"
                  >
                    <span>{loading ? 'Đang xác thực...' : 'Đăng Nhập Hệ Thống'}</span>
                    {!loading && <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                  </button>
                </form>

                {/* Instant Demo Login Section (Direct Account Fill & Login) */}
                <div className="mt-6 pt-5 border-t border-white/10">
                  <div className="text-[11px] font-mono font-bold text-[#94A3B8] uppercase tracking-wider mb-3 flex items-center justify-between">
                    <span>Đăng Nhập Nhanh Kiểm Thử</span>
                    <span className="text-[10px] text-[#22C55E]">PASS: password123</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('admin')}
                      className="p-3 rounded-xl border border-white/10 hover:border-[#38BDF8] bg-[#0F172A]/80 hover:bg-[#272F42] text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold font-mono text-[#F8FAFC] group-hover:text-[#38BDF8]">
                          Tài Khoản Admin
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30 font-semibold">
                          ADMIN
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8] mt-1">
                        user: <strong className="text-[#F8FAFC]">admin</strong>
                      </div>
                      <div className="text-[10px] text-[#94A3B8] mt-0.5">
                        Vào giao diện Quản lý & Cấp mã
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('patient_le')}
                      className="p-3 rounded-xl border border-white/10 hover:border-[#22C55E] bg-[#0F172A]/80 hover:bg-[#272F42] text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold font-mono text-[#F8FAFC] group-hover:text-[#22C55E]">
                          Tài Khoản Khách
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 font-semibold">
                          KHÁCH
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8] mt-1">
                        user: <strong className="text-[#F8FAFC]">patient_le</strong>
                      </div>
                      <div className="text-[10px] text-[#94A3B8] mt-0.5">
                        Vào giao diện Nhập mã đo 1 lần
                      </div>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Customer Account Activation Form */
              <form className="space-y-3.5" onSubmit={handleActivateCustomer} noValidate>
                <div className="p-3 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#F8FAFC] leading-relaxed flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Nhập <strong>Số điện thoại</strong> hoặc <strong>Mã khách hàng</strong> được cấp khi mua cảm biến để tạo tài khoản đo và lưu thông số.
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="activate-identifier"
                    className="block text-xs font-bold text-[#F8FAFC] mb-1 font-mono"
                  >
                    Số điện thoại hoặc Mã khách hàng
                  </label>
                  <input
                    ref={activateInputRef}
                    id="activate-identifier"
                    type="text"
                    value={patientIdentifier}
                    onChange={(e) => setPatientIdentifier(e.target.value)}
                    required
                    placeholder="VD: 0988 765 432 hoặc CUST-8802"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 font-mono focus:outline-none focus:border-[#22C55E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="activate-username"
                    className="block text-xs font-bold text-[#F8FAFC] mb-1 font-mono"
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
                    className="w-full px-3.5 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 font-mono focus:outline-none focus:border-[#22C55E]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="activate-password"
                      className="block text-xs font-bold text-[#F8FAFC] font-mono"
                    >
                      Mật khẩu mới
                    </label>
                    <span className="text-[11px] text-[#94A3B8]">Tối thiểu 8 ký tự</span>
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
                      className="w-full pl-3.5 pr-11 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#22C55E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#94A3B8] hover:text-[#F8FAFC] rounded-lg transition cursor-pointer"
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
                    className="block text-xs font-bold text-[#F8FAFC] mb-1 font-mono"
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
                    className="w-full px-3.5 py-2.5 text-sm border border-[#475569] rounded-xl bg-[#0F172A]/90 text-[#F8FAFC] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#22C55E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center py-3 px-4 rounded-xl text-sm font-bold font-mono text-[#0F172A] bg-[#22C55E] hover:bg-[#16A34A] shadow-[0_0_25px_rgba(34,197,94,0.35)] transition cursor-pointer disabled:opacity-50 min-h-[46px] mt-2"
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
