import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth, ROLES } from '../../context/AuthContext';
import {
  Activity,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  Stethoscope,
  HeartPulse,
  Cpu,
} from 'lucide-react';

const PORTAL_CHARACTERS = [
  {
    role: ROLES.CLINICIAN,
    title: 'BÁC SĨ LÂM SÀNG',
    subtitle: 'Chuyên Gia Chẩn Đoán & Chỉnh Hình',
    description:
      'Phân tích bản đồ áp lực bàn chân 2D, đánh giá chỉ số vòm chân và kê toa cấu hình lót giày y khoa cá nhân hóa.',
    defaultUsername: 'dr_nguyen',
    userLabel: 'Mã bác sĩ / Tài khoản',
    userPlaceholder: 'Nhập mã bác sĩ hoặc tên tài khoản',
    primaryIcon: Stethoscope,
    headerGradient: 'from-emerald-600 via-teal-600 to-emerald-700',
    pillarBg: 'from-emerald-950/85 via-slate-900/95 to-slate-950',
    borderGlow: 'hover:border-emerald-400/80 focus-visible:border-emerald-400',
    auraColor: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
    rippleBorder: 'border-emerald-400/60',
    btnClass:
      'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-lg shadow-emerald-950/50',
  },
  {
    role: ROLES.CUSTOMER,
    title: 'BỆNH NHÂN',
    subtitle: 'Khách Hàng & Theo Dõi Sức Khỏe',
    description:
      'Tra cứu hồ sơ sinh trắc học bàn chân cá nhân, xem phác đồ lót giày được bác sĩ chỉ định và lịch sử bước đi.',
    defaultUsername: 'patient_le',
    userLabel: 'Mã bệnh nhân / Tài khoản',
    userPlaceholder: 'Nhập mã bệnh nhân hoặc số điện thoại',
    primaryIcon: HeartPulse,
    headerGradient: 'from-cyan-600 via-sky-600 to-blue-700',
    pillarBg: 'from-cyan-950/85 via-slate-900/95 to-slate-950',
    borderGlow: 'hover:border-cyan-400/80 focus-visible:border-cyan-400',
    auraColor: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300',
    rippleBorder: 'border-cyan-400/60',
    btnClass:
      'bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 text-white shadow-lg shadow-cyan-950/50',
  },
  {
    role: ROLES.TECHNICIAN,
    title: 'KỸ THUẬT VIÊN',
    subtitle: 'Vận Hành Đo Đạc & Cảm Biến Y Sinh',
    description:
      'Tiếp nhận thông số nhân trắc học, kết nối thiết bị lót giày thông minh và thu thập luồng dữ liệu áp lực.',
    defaultUsername: 'tech_tran',
    userLabel: 'Mã kỹ thuật viên / Tài khoản',
    userPlaceholder: 'Nhập mã kỹ thuật viên hoặc tài khoản',
    primaryIcon: Cpu,
    headerGradient: 'from-amber-500 via-orange-600 to-amber-700',
    pillarBg: 'from-amber-950/80 via-slate-900/95 to-slate-950',
    borderGlow: 'hover:border-amber-400/80 focus-visible:border-amber-400',
    auraColor: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    rippleBorder: 'border-amber-400/60',
    btnClass:
      'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-lg shadow-amber-950/50',
  },
];

export const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, registerPatient, loading } = useAuth();

  const [selectedRole, setSelectedRole] = useState(null);
  const [hoveredRole, setHoveredRole] = useState(null);
  const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' | 'ACTIVATE' (Model 1 for Patient)

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);

  // Patient Activation (Sign-up Model 1) form state
  const [patientIdentifier, setPatientIdentifier] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const usernameInputRef = useRef(null);

  const activePortal = PORTAL_CHARACTERS.find((opt) => opt.role === selectedRole);

  useEffect(() => {
    if (selectedRole) {
      const timer = setTimeout(() => {
        usernameInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [selectedRole, authMode]);

  const handleSelectPortal = (option) => {
    setSelectedRole(option.role);
    setAuthMode('LOGIN');
    setUsername(option.defaultUsername);
    setPassword('password123');
    setPatientIdentifier('');
    setRegUsername('');
    setRegPassword('');
    setRegConfirmPassword('');
    setErrorMsg('');
  };

  const handleBackToSelection = () => {
    setSelectedRole(null);
    setAuthMode('LOGIN');
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim()) {
      setErrorMsg('Vui lòng nhập thông tin tài khoản để tiếp tục.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }

    const result = await login(username, password, selectedRole);
    if (result.success) {
      const redirectPath =
        selectedRole === ROLES.CUSTOMER ? '/my-profile' : '/patients';
      navigate(location.state?.from?.pathname || redirectPath, { replace: true });
    } else {
      setErrorMsg(result.error || 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.');
    }
  };

  const handleActivatePatient = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!patientIdentifier.trim()) {
      setErrorMsg('Vui lòng nhập Số điện thoại hoặc Mã bệnh nhân đã đăng ký tại phòng khám.');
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

    const result = await registerPatient(patientIdentifier.trim(), regUsername.trim(), regPassword);
    if (result.success) {
      navigate('/my-profile', { replace: true });
    } else {
      setErrorMsg(result.error || 'Kích hoạt tài khoản không thành công.');
    }
  };

  return (
    <div className="min-h-dvh w-full bg-slate-950 text-white flex flex-col overflow-x-hidden select-none">
      {/* STEP 1: FULL-SCREEN MINIMALIST CHARACTER POSTER SELECTION */}
      {!selectedRole ? (
        <div className="min-h-dvh w-full flex flex-col">
          {/* Top Full-Width Header Bar */}
          <header className="h-16 px-6 bg-slate-950/90 border-b border-slate-800/80 flex items-center justify-between shrink-0 z-20">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-700 flex items-center justify-center shadow-md shadow-cyan-950/50 border border-cyan-300/30">
                <Activity className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-wider text-white uppercase">
                  SMART ORTHOTIC INSOLE
                </h1>
                <p className="text-[11px] text-slate-400">
                  Hệ Thống Phân Tích Dáng Đi & Thiết Kế Lót Giày Y Khoa
                </p>
              </div>
            </div>
          </header>

          {/* 3 Full-Height Minimalist Character Pillars */}
          <div
            className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-7 p-5 sm:p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black"
            role="region"
            aria-label="Chọn vai trò truy cập hệ thống"
          >
            {PORTAL_CHARACTERS.map((char) => {
              const PrimaryIcon = char.primaryIcon;
              const isHovered = hoveredRole === char.role;

              return (
                <div
                  key={char.role}
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() => setHoveredRole(char.role)}
                  onMouseLeave={() => setHoveredRole(null)}
                  onFocus={() => setHoveredRole(char.role)}
                  onBlur={() => setHoveredRole(null)}
                  onClick={() => handleSelectPortal(char)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPortal(char);
                    }
                  }}
                  aria-label={`Chọn vai trò ${char.title} - ${char.subtitle}`}
                  className={`group relative flex flex-col justify-between rounded-3xl border-2 border-slate-800/80 bg-gradient-to-b ${char.pillarBg} overflow-hidden transition-all duration-300 ${char.borderGlow} ${
                    isHovered ? 'lg:-translate-y-2 shadow-2xl' : 'shadow-lg'
                  } min-h-[420px] lg:min-h-[calc(100dvh-8rem)]`}
                >
                  {/* Top Banner Header */}
                  <div
                    className={`w-full py-5 px-6 bg-gradient-to-r ${char.headerGradient} border-b border-white/15 text-center relative overflow-hidden shrink-0 z-10`}
                  >
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-wide text-white uppercase drop-shadow-xs">
                      {char.title}
                    </h2>
                    <div className="text-xs font-medium text-white/90 mt-1">
                      {char.subtitle}
                    </div>
                  </div>

                  {/* Center Visual Stage (Heartbeat Circle + Expanding Ripple Waves) & Concise Description */}
                  <div className="flex-1 flex flex-col items-center justify-center px-8 py-12 relative">
                    <div className="relative flex items-center justify-center w-52 h-52 sm:w-60 sm:h-60">
                      {/* Expanding & Fading Ripple Waves on Hover */}
                      {isHovered && (
                        <>
                          <span
                            className={`absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 ${char.rippleBorder} pointer-events-none animate-ripple-1`}
                            aria-hidden="true"
                          />
                          <span
                            className={`absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 ${char.rippleBorder} pointer-events-none animate-ripple-2`}
                            aria-hidden="true"
                          />
                          <span
                            className={`absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border ${char.rippleBorder} pointer-events-none animate-ripple-3`}
                            aria-hidden="true"
                          />
                        </>
                      )}

                      {/* Static subtle outer ring when idle */}
                      {!isHovered && (
                        <span
                          className="absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full border border-dashed border-white/15 pointer-events-none transition-opacity duration-300"
                          aria-hidden="true"
                        />
                      )}

                      {/* Core Circle with Heartbeat Effect on Hover */}
                      <div
                        className={`relative z-10 w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 ${char.auraColor} flex flex-col items-center justify-center shadow-inner transition-transform duration-300 ${
                          isHovered ? 'animate-heartbeat' : ''
                        }`}
                      >
                        <PrimaryIcon className="w-16 h-16 sm:w-20 sm:h-20 stroke-[1.5]" aria-hidden="true" />
                      </div>
                    </div>

                    <p className="mt-10 text-sm text-slate-300/95 text-center max-w-xs leading-relaxed font-normal z-10">
                      {char.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* STEP 2: DEDICATED LOGIN MODAL OVER FULL-SCREEN BACKDROP */
        <div className="min-h-dvh w-full flex flex-col justify-center items-center p-4 sm:p-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black relative">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden select-text">
            {/* Role Banner Top */}
            {activePortal && (
              <div
                className={`px-6 py-5 bg-gradient-to-r ${activePortal.headerGradient} text-white flex items-center justify-between`}
              >
                <div className="flex items-center space-x-3">
                  <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center">
                    <activePortal.primaryIcon className="w-6 h-6 text-white" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-white/80 font-semibold">
                      CỔNG ĐĂNG NHẬP
                    </div>
                    <h2 className="text-lg font-extrabold tracking-tight uppercase">
                      {activePortal.title}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleBackToSelection}
                  aria-label="Đổi vai trò"
                  title="Đổi vai trò"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-black/25 hover:bg-black/40 text-white border border-white/20 transition shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="p-6 sm:p-8">
              {/* Patient Portal Mode Switcher: Login vs Model 1 Account Activation */}
              {selectedRole === ROLES.CUSTOMER && (
                <div
                  className="grid grid-cols-2 p-1 mb-5 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold"
                  role="tablist"
                  aria-label="Chế độ truy cập cổng bệnh nhân"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'LOGIN'}
                    onClick={() => {
                      setAuthMode('LOGIN');
                      setErrorMsg('');
                    }}
                    className={`py-2 rounded-lg transition ${
                      authMode === 'LOGIN'
                        ? 'bg-white text-cyan-800 shadow-2xs font-bold'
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
                    className={`py-2 rounded-lg transition ${
                      authMode === 'ACTIVATE'
                        ? 'bg-white text-cyan-800 shadow-2xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Kích hoạt hồ sơ
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center"
                >
                  <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {authMode === 'LOGIN' ? (
                /* Standard Login Form */
                <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {activePortal?.userLabel || 'Tài khoản'}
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
                      placeholder={activePortal?.userPlaceholder || 'Nhập tên đăng nhập'}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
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
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition"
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
                    className={`w-full flex items-center justify-center py-3 px-4 rounded-xl text-sm font-bold uppercase tracking-wider transition disabled:opacity-50 min-h-[46px] mt-2 ${
                      activePortal?.btnClass || 'bg-cyan-700 text-white'
                    }`}
                  >
                    {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </button>
                </form>
              ) : (
                /* Model 1: Patient Profile Activation Form (Requires pre-existing Clinician/Technician record) */
                <form className="space-y-3.5" onSubmit={handleActivatePatient} noValidate>
                  <div className="p-3 rounded-xl bg-cyan-50/80 border border-cyan-200 text-xs text-slate-700 leading-relaxed">
                    Nhập <strong>Số điện thoại</strong> hoặc <strong>Mã bệnh nhân</strong> đã được Bác sĩ / Kỹ thuật viên tạo tại phòng khám để kích hoạt tài khoản.
                  </div>

                  <div>
                    <label
                      htmlFor="activate-identifier"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Số điện thoại hoặc Mã bệnh nhân
                    </label>
                    <input
                      ref={usernameInputRef}
                      id="activate-identifier"
                      type="text"
                      value={patientIdentifier}
                      onChange={(e) => setPatientIdentifier(e.target.value)}
                      required
                      placeholder="VD: 0988 765 432 hoặc CUST-8802"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="activate-username"
                      className="block text-xs font-semibold text-slate-700 mb-1"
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
                      placeholder="VD: patient_thuha"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="activate-password"
                        className="block text-xs font-semibold text-slate-700"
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
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition"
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
                      className="block text-xs font-semibold text-slate-700 mb-1"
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
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 text-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full flex items-center justify-center py-3 px-4 rounded-xl text-sm font-bold uppercase tracking-wider transition disabled:opacity-50 min-h-[46px] mt-2 ${
                      activePortal?.btnClass || 'bg-cyan-700 text-white'
                    }`}
                  >
                    {loading ? 'Đang kích hoạt...' : 'Kích hoạt tài khoản'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
