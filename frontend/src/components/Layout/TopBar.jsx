import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Activity,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Cpu,
  Users,
  KeyRound,
} from 'lucide-react';

export const TopBar = ({ onToggleMobileMenu, isMobileMenuOpen }) => {
  const { user, isCustomer, logout, gatewayStatus } = useAuth();

  const navPillClass = ({ isActive }) =>
    `inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-mono font-semibold transition-all duration-200 min-h-[40px] ${
      isActive
        ? 'bg-[#22C55E] text-[#0F172A] shadow-[0_0_20px_rgba(34,197,94,0.35)] font-bold'
        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5'
    }`;

  return (
    <header className="h-[4.25rem] bg-[#0F172A]/85 backdrop-blur-xl border-b border-white/10 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between">
      {/* Left: Brand Identity & Hardware Status */}
      <div className="flex items-center space-x-3.5">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label={isMobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={Boolean(isMobileMenuOpen)}
            className="lg:hidden p-2 -ml-1 rounded-xl text-[#94A3B8] hover:text-white hover:bg-white/10 transition min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        )}

        <div className="w-10 h-10 rounded-xl bg-[#1B2336] border border-[#22C55E]/40 flex items-center justify-center shadow-[0_0_15px_rgba(34,197,94,0.2)] shrink-0">
          <Activity className="w-5 h-5 text-[#22C55E]" aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-sm sm:text-base font-mono font-bold text-[#F8FAFC] tracking-tight leading-none">
              INSOLE.VERIFY
            </h1>
            <span className="hidden sm:inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
              <span>{gatewayStatus === 'UP' ? 'GATEWAY LIVE' : 'VERIFY READY'}</span>
            </span>
          </div>
          <p className="text-[11px] text-[#94A3B8] mt-1 font-sans line-clamp-1">
            {isCustomer
              ? 'Customer Hardware & One-Time Token Station'
              : 'Admin Command Center • Sensor & Token Provisioning'}
          </p>
        </div>
      </div>

      {/* Center: Floating Glassmorphism Command Navigation (Desktop) */}
      <nav
        aria-label="Điều hướng chính"
        className="hidden lg:flex items-center p-1 rounded-2xl bg-[#1B2336]/90 border border-white/10 space-x-1"
      >
        {!isCustomer ? (
          <>
            <NavLink to="/patients" className={navPillClass}>
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>01. Người Mua & Cảm Biến</span>
            </NavLink>
            <NavLink to="/sessions" className={navPillClass}>
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>02. Cấp Mã 1 Lần & Sổ Cái</span>
            </NavLink>
          </>
        ) : (
          <NavLink to="/my-profile" className={navPillClass}>
            <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Trạm Đo Cảm Biến & Mã 1 Lần</span>
          </NavLink>
        )}
      </nav>

      {/* Right: Role Status Pill, User Info & Logout */}
      <div className="flex items-center space-x-3">
        <div className="hidden sm:block">
          {isCustomer ? (
            <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-[#1B2336] text-[#22C55E] border border-[#22C55E]/30">
              <Cpu className="w-3.5 h-3.5 text-[#22C55E]" aria-hidden="true" />
              <span>BUYER_PORTAL</span>
            </span>
          ) : (
            <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-[#1B2336] text-sky-400 border border-sky-400/30">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>ADMIN_ROOT</span>
            </span>
          )}
        </div>

        <div className="hidden md:flex flex-col text-right border-l border-white/10 pl-3">
          <span className="text-xs font-semibold text-[#F8FAFC]">{user?.displayName}</span>
          <span className="text-[11px] font-mono text-[#94A3B8]">@{user?.username}</span>
        </div>

        <button
          type="button"
          onClick={logout}
          aria-label="Đăng xuất khỏi hệ thống"
          className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-mono font-semibold text-[#F8FAFC] hover:text-white bg-[#1B2336] hover:bg-[#EF4444]/20 border border-white/10 hover:border-[#EF4444]/50 rounded-xl transition min-h-[40px]"
          title="Đăng xuất"
        >
          <LogOut className="w-4 h-4 text-[#EF4444]" aria-hidden="true" />
          <span className="hidden sm:inline">THOÁT</span>
        </button>
      </div>
    </header>
  );
};
