import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Footprints,
  Cpu,
  ShieldCheck,
  Layers,
  Sparkles,
  ArrowRight,
  LogIn,
  UserPlus,
  CheckCircle2,
  Zap,
  Sliders,
  ChevronRight,
  TrendingUp,
  BarChart3,
  Award,
} from 'lucide-react';
import { AuthModal } from './AuthModal';
import { ThermalFootMap } from '../../components/Biomechanical/ThermalFootMap';

export const LandingPage = ({ initialAuthOpen = false }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [authModalOpen, setAuthModalOpen] = useState(initialAuthOpen);
  const [authTab, setAuthTab] = useState('LOGIN'); // 'LOGIN' | 'REGISTER'

  // Interactive Foot Arch Demo Showcase State
  const [selectedArchType, setSelectedArchType] = useState('NORMAL'); // 'FLAT' | 'NORMAL' | 'HIGH'

  useEffect(() => {
    if (initialAuthOpen) {
      setAuthModalOpen(true);
    }
  }, [initialAuthOpen]);

  const openLogin = () => {
    setAuthTab('LOGIN');
    setAuthModalOpen(true);
  };

  const openRegister = () => {
    setAuthTab('REGISTER');
    setAuthModalOpen(true);
  };

  // Close modal and cleanly reset URL to / if user was on /login
  const handleCloseModal = () => {
    setAuthModalOpen(false);
    if (location.pathname === '/login') {
      navigate('/', { replace: true });
    }
  };

  // Smooth scroll helper without modifying browser URL hash (removes unsightly #hero, #features fragments)
  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Biomechanical profiles for interactive demo (100% generic product simulation, NO personal data)
  const ARCH_PROFILES = {
    FLAT: {
      title: 'Bàn Chân Bẹt (Low Arch / Flat Foot)',
      badge: 'Cần nâng đỡ vòm',
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
      description:
        'Vòm chân hạ thấp làm diện tích tiếp xúc tăng cao ở bờ trong. Lực dồn lệch dễ gây đau gân cơ mác và viêm cân gan chân.',
      archIndex: '0.33',
      archIndexStatus: 'Chỉ số vòm thấp (< 0.21 hoặc > 0.26)',
      recomSupport: 'Đệm nâng vòm 18.0 mm',
      recomMaterial: 'TPU 90A (Độ cứng vững cao)',
      heatLevels: {
        heel: '#EF4444', // 280 kPa
        midfoot: '#F59E0B', // 160 kPa (áp lực lớn ở bờ trong)
        metatarsal1: '#EF4444', // 290 kPa
        metatarsal5: '#10B981', // 120 kPa
        hallux: '#F59E0B', // 210 kPa
      },
      pressures: { p0: 255, p1: 195, p2: 248, p3: 120, p4: 185, p5: 82 },
    },
    NORMAL: {
      title: 'Bàn Chân Bình Thường (Neutral Arch)',
      badge: 'Cân bằng chuẩn y khoa',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      description:
        'Trọng lực cơ thể phân bổ đều trên 3 điểm trụ: gót chân, ức ngón cái và ức ngón út. Vòm cong tự nhiên giảm chấn hiệu quả.',
      archIndex: '0.24',
      archIndexStatus: 'Chỉ số vòm lý tưởng (0.21 - 0.26)',
      recomSupport: 'Đệm cân bằng giải phẫu 14.0 mm',
      recomMaterial: 'TPU 85A (Đàn hồi êm ái)',
      heatLevels: {
        heel: '#F59E0B', // 220 kPa
        midfoot: '#0EA5E9', // 60 kPa (vòm cong không đè nặng)
        metatarsal1: '#10B981', // 180 kPa
        metatarsal5: '#0EA5E9', // 140 kPa
        hallux: '#10B981', // 170 kPa
      },
      pressures: { p0: 250, p1: 165, p2: 222, p3: 175, p4: 30, p5: 92 },
    },
    HIGH: {
      title: 'Bàn Chân Vòm Cao (High Arch / Cavus)',
      badge: 'Cần giảm chấn gót & ức',
      badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
      description:
        'Vòm chân quá cao làm diện tích tiếp xúc thu hẹp, áp lực tập trung cực lớn vào gót chân và khớp xương bàn ngón.',
      archIndex: '0.16',
      archIndexStatus: 'Chỉ số vòm cao (< 0.21)',
      recomSupport: 'Đệm lấp đầy hõm vòm 21.0 mm',
      recomMaterial: 'Dual-Density EVA + TPU 80A',
      heatLevels: {
        heel: '#DC2626', // 340 kPa (quá tải)
        midfoot: '#E2E8F0', // 15 kPa (gần như không chạm đất)
        metatarsal1: '#EF4444', // 310 kPa
        metatarsal5: '#EF4444', // 280 kPa
        hallux: '#F59E0B', // 230 kPa
      },
      pressures: { p0: 270, p1: 210, p2: 265, p3: 245, p4: 6, p5: 28 },
    },
  };

  const currentProfile = ARCH_PROFILES[selectedArchType];

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/50 via-slate-50 to-white text-slate-900 font-sans selection:bg-teal-500 selection:text-white relative overflow-x-hidden">
      {/* Ambient Decorative Glow Lights */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-teal-300/20 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />
      <div className="fixed top-1/3 right-10 w-[30rem] h-[30rem] bg-sky-200/25 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-10 left-10 w-80 h-80 bg-emerald-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* TOP FLOATING NAVIGATION BAR */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/80 border-b border-teal-100/70 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* GÓC TRÊN BÊN TRÁI: LOGO THƯƠNG HIỆU */}
          <button
            type="button"
            onClick={() => scrollToSection('hero-section')}
            className="flex items-center space-x-2.5 group cursor-pointer text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-teal-500/25 group-hover:scale-105 transition-transform">
              <Footprints className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 group-hover:text-teal-700 transition-colors block">
                SoleSense AI
              </span>
              <span className="text-[10px] text-teal-600 font-semibold block leading-tight">
                Smart Orthotics Platform
              </span>
            </div>
          </button>

          {/* Navigation Links (Center) */}
          <nav className="hidden lg:flex items-center space-x-8 text-sm font-bold text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('showcase-section')}
              className="hover:text-teal-700 transition cursor-pointer"
            >
              Mô Phỏng Áp Lực
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works-section')}
              className="hover:text-teal-700 transition cursor-pointer"
            >
              Quy Trình 3 Bước
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('tech-section')}
              className="hover:text-teal-700 transition cursor-pointer"
            >
              Công Nghệ FSR
            </button>
          </nav>

          {/* GÓC TRÊN BÊN PHẢI: CỤM NÚT ĐĂNG KÝ / ĐĂNG NHẬP */}
          <div className="flex items-center space-x-3">
            <div className="flex items-center p-1 bg-teal-50/90 rounded-2xl border border-teal-200/70 shadow-sm">
              <button
                type="button"
                onClick={openLogin}
                className="px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-teal-800 hover:text-teal-950 hover:bg-white transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shadow-teal-500/10"
              >
                <LogIn className="w-4 h-4 text-teal-600" aria-hidden="true" />
                <span>Đăng Nhập</span>
              </button>

              <button
                type="button"
                onClick={openRegister}
                className="px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shadow-teal-600/30"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Đăng Ký</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="hero-section" className="relative pt-12 pb-20 lg:pt-20 lg:pb-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Hero Headlines */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-100/90 text-teal-800 text-xs font-extrabold border border-teal-200 shadow-sm">
                <Sparkles className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <span>Giải Pháp Đột Phá Cho Sức Khỏe Bàn Chân Người Việt</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.15]">
                Đo Lường Áp Lực Bàn Chân.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600">
                  Cá Nhân Hóa Lót Giày 3D.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                Hệ thống cảm biến màng mỏng thông minh kết hợp trí tuệ nhân tạo phân tích 6 vùng áp lực gan chân, phát hiện bàn chân bẹt hoặc lệch trục và xuất thông số đệm lót 3D chuẩn xác từng milimet.
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <button
                  type="button"
                  onClick={openLogin}
                  className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-base shadow-xl shadow-teal-500/25 hover:shadow-teal-500/40 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-5 h-5" aria-hidden="true" />
                  <span>Trải Nghiệm Đo Áp Lực Ngay</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('showcase-section')}
                  className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 font-extrabold text-base border border-slate-200 shadow-sm hover:border-slate-300 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sliders className="w-5 h-5 text-teal-600" aria-hidden="true" />
                  <span>Xem Mô Phỏng Vòm Chân</span>
                </button>
              </div>

              {/* Key Trust Signals */}
              <div className="pt-6 border-t border-slate-200/80 grid grid-cols-3 gap-4 max-w-xl mx-auto lg:mx-0 text-left">
                <div>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 block font-mono">
                    50 Hz
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Tốc độ quét đa điểm</span>
                </div>
                <div>
                  <span className="text-xl sm:text-2xl font-black text-teal-700 block font-mono">
                    Độ chuẩn xác cao
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Thuật toán Arch Index</span>
                </div>
                <div>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 block font-mono">
                    TPU / EVA
                  </span>
                  <span className="text-xs text-slate-500 font-medium">Tương thích in 3D y khoa</span>
                </div>
              </div>
            </div>

            {/* Right Column: Dynamic Interactive Foot Pressure Visual Preview (Generic Demo) */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md p-6 sm:p-8 rounded-3xl bg-white/90 backdrop-blur-xl border border-teal-100 shadow-2xl shadow-teal-900/10">
                {/* Visual Header */}
                <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Mô Phỏng Cảm Biến Áp Lực 6 Điểm
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-bold border border-teal-200">
                    Live Demo
                  </span>
                </div>

                {/* Foot Biomechanical Thermal Heatmap */}
                <div className="flex items-center justify-center py-4">
                  <ThermalFootMap
                    pressures={currentProfile.pressures}
                    className="w-52 h-84"
                    ariaLabel="Mô phỏng bản đồ nhiệt áp lực bàn chân 6 điểm"
                  />
                </div>

                {/* Bottom Callout */}
                <div className="mt-3 p-3 rounded-2xl bg-teal-50/70 border border-teal-200/60 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-teal-900 block">
                      Tự Động Tính Chỉ Số Vòm Chân
                    </span>
                    <span className="text-teal-700 text-[11px]">
                      Hỗ trợ đề xuất độ cao đệm nâng vòm cá nhân hóa
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={openLogin}
                    className="p-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition cursor-pointer"
                    aria-label="Khám phá ngay"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE SHOWCASE: CHUẨN ĐOÁN 3 DẠNG VÒM CHÂN (Khách tương tác trực tiếp) */}
      <section id="showcase-section" className="py-20 bg-white border-y border-teal-100/60 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
            <span className="text-xs font-extrabold text-teal-700 uppercase tracking-widest block">
              Trực Quan Hóa Cơ Sinh Học
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Phân Tích 3 Dạng Bàn Chân Thường Gặp
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Bấm chọn từng dạng vòm chân bên dưới để xem mô phỏng phân bố trọng lực và giải pháp đế lót y khoa tương ứng.
            </p>

            {/* 3 Interactive Buttons */}
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 border border-slate-200 gap-1.5 mt-4">
              <button
                type="button"
                onClick={() => setSelectedArchType('FLAT')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  selectedArchType === 'FLAT'
                    ? 'bg-white text-amber-900 shadow-md shadow-amber-500/10'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🦶 Bàn Chân Bẹt
              </button>
              <button
                type="button"
                onClick={() => setSelectedArchType('NORMAL')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  selectedArchType === 'NORMAL'
                    ? 'bg-white text-emerald-900 shadow-md shadow-emerald-500/10'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🦶 Bàn Chân Bình Thường
              </button>
              <button
                type="button"
                onClick={() => setSelectedArchType('HIGH')}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  selectedArchType === 'HIGH'
                    ? 'bg-white text-sky-900 shadow-md shadow-sky-500/10'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🦶 Bàn Chân Vòm Cao
              </button>
            </div>
          </div>

          {/* Dynamic Card Display */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Box 1: Tình trạng sinh học */}
            <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Tình trạng thực tế</span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-black border ${currentProfile.badgeColor}`}
                >
                  {currentProfile.badge}
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-900">{currentProfile.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {currentProfile.description}
              </p>
            </div>

            {/* Box 2: Chỉ số Arch Index */}
            <div className="p-6 rounded-3xl bg-teal-50/60 border border-teal-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-700 uppercase">Chỉ số vòm AI</span>
                <BarChart3 className="w-4 h-4 text-teal-600" />
              </div>
              <div>
                <span className="text-3xl sm:text-4xl font-black text-teal-900 font-mono block">
                  {currentProfile.archIndex}
                </span>
                <span className="text-xs font-bold text-teal-700 block mt-1">
                  {currentProfile.archIndexStatus}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Được tính toán tự động qua tỷ lệ diện tích áp lực phần giữa so với toàn bộ bàn chân.
              </p>
            </div>

            {/* Box 3: Giải pháp lót giày 3D */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Khuyến nghị in 3D</span>
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Đệm nâng vòm:</span>
                  <span className="font-extrabold text-slate-900 font-mono">
                    {currentProfile.recomSupport}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Vật liệu đề xuất:</span>
                  <span className="font-extrabold text-teal-700">
                    {currentProfile.recomMaterial}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={openLogin}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Đo thông số bàn chân của bạn</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS: QUY TRÌNH 3 BƯỚC ĐƠN GIẢN */}
      <section id="how-it-works-section" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <span className="text-xs font-extrabold text-teal-700 uppercase tracking-widest block">
            Quy Trình Khách Hàng
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            3 Bước Đo Lường & Sở Hữu Lót Giày 3D
          </h2>
          <p className="text-slate-600 text-sm">
            Trải nghiệm tối giản, không cần cài đặt phức tạp, thiết bị tự động đồng bộ ngay trên trình duyệt.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {/* Step 1 */}
          <div className="p-8 rounded-3xl bg-white border border-slate-200/90 shadow-lg shadow-slate-100 space-y-4 hover:border-teal-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-800 font-black text-lg flex items-center justify-center font-mono">
              01
            </div>
            <h3 className="text-lg font-black text-slate-900">Nhận Thiết Bị Cảm Biến</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Thiết bị cảm biến màng mỏng siêu nhẹ được liên kết sẵn vào tài khoản mua hàng của bạn với mã rút gọn dễ nhớ.
            </p>
            <div className="pt-2 text-xs font-bold text-teal-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Đo 2 bàn chân không giới hạn trọn đời</span>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-8 rounded-3xl bg-white border border-slate-200/90 shadow-lg shadow-slate-100 space-y-4 hover:border-teal-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-lg flex items-center justify-center font-mono">
              02
            </div>
            <h3 className="text-lg font-black text-slate-900">Đứng Lên Quét 5 Giây</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Đặt bàn chân lên cảm biến và bấm Quét trên giao diện web. Hệ thống thu thập áp lực đa điểm ở tần số 50Hz.
            </p>
            <div className="pt-2 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Thời gian đo nhanh chóng</span>
            </div>
          </div>

          {/* Step 3 */}
          <div className="p-8 rounded-3xl bg-white border border-slate-200/90 shadow-lg shadow-slate-100 space-y-4 hover:border-teal-300 transition-all">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-800 font-black text-lg flex items-center justify-center font-mono">
              03
            </div>
            <h3 className="text-lg font-black text-slate-900">Nhận Lót Giày In 3D</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hồ sơ áp lực xuất thông số độ cao vòm chân và độ đàn hồi vật liệu, sẵn sàng đưa vào quy trình in 3D y khoa.
            </p>
            <div className="pt-2 text-xs font-bold text-sky-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Chăm sóc vòm chân bền bỉ</span>
            </div>
          </div>
        </div>
      </section>

      {/* BENTO GRID: CÔNG NGHỆ VƯỢT TRỘI */}
      <section id="tech-section" className="py-20 bg-slate-50 border-t border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-extrabold text-teal-700 uppercase tracking-widest block">
              Công Nghệ Phần Cứng & AI
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Độ Chính Xác Chuẩn Y Khoa
            </h2>
            <p className="text-slate-600 text-sm">
              Kết hợp cảm biến FSR màng mỏng độ nhạy cao và vi điều khiển đồng bộ đám mây thời gian thực.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="md:col-span-2 p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center">
                <Cpu className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Màng Cảm Biến FSR Đa Điểm Siêu Mỏng
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Độ dày dưới 0.5mm, dải đo áp lực từ 10 kPa đến 500 kPa với độ tuyến tính cao, phản hồi tức thì từng bước đi mà không gây cộm chân.
              </p>
            </div>

            <div className="md:col-span-2 p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Bảo Mật Dữ Liệu & Quyền Riêng Tư
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mã hóa đường truyền an toàn, ẩn danh mã thiết bị ngoại vi và bảo vệ thông số y sinh học theo tiêu chuẩn cao cấp.
              </p>
            </div>

            <div className="md:col-span-2 p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Tích Hợp Trực Tiếp Quy Trình In 3D
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tự động tính toán thông số STL/G-code cho máy in vật liệu TPU linh hoạt, biến dữ liệu quét thành sản phẩm thực tế chỉ sau vài giờ.
              </p>
            </div>

            <div className="md:col-span-2 p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-slate-900">
                Theo Dõi Biến Thiên Áp Lực Dài Hạn
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Lưu giữ lịch sử các phiên đo để đánh giá mức độ cải thiện vòm chân sau thời gian mang lót chỉnh hình định kỳ.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM HERO CTA BANNER */}
      <section className="py-20 relative overflow-hidden bg-gradient-to-r from-teal-700 via-teal-800 to-emerald-900 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 text-teal-200 text-xs font-bold backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Khởi Đầu Cho Đôi Chân Khỏe Mạnh</span>
          </span>

          <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Sẵn Sàng Khám Phá Thông Số Bàn Chân Của Bạn?
          </h2>

          <p className="text-teal-100 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Đăng nhập vào hệ thống để bắt đầu phiên đo mới hoặc tạo tài khoản để quản lý thiết bị và lịch sử đo áp lực gan chân.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              type="button"
              onClick={openRegister}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white hover:bg-slate-100 text-teal-900 font-black text-sm shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-teal-700" />
              <span>Đăng Ký Tài Khoản Mới</span>
            </button>

            <button
              type="button"
              onClick={openLogin}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-teal-600/80 hover:bg-teal-600 text-white font-black text-sm border border-teal-400/40 backdrop-blur-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng Nhập Vào Hệ Thống</span>
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <Footprints className="w-3.5 h-3.5" />
            </div>
            <span className="font-extrabold text-slate-900">SoleSense AI</span>
            <span>— Nền tảng cảm biến áp lực & lót giày y khoa 3D</span>
          </div>

          <div className="flex items-center space-x-6">
            <span>Chính sách bảo mật</span>
            <span>Điều khoản sử dụng</span>
            <span>Hỗ trợ kỹ thuật</span>
          </div>
        </div>
      </footer>

      {/* AUTH OVERLAY MODAL (BẬT LÊN KHI BẤM ĐĂNG KÝ / ĐĂNG NHẬP) */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={handleCloseModal}
        initialTab={authTab}
      />
    </div>
  );
};
