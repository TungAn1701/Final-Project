import React from 'react';
import { useAuth, ROLES } from '../../context/AuthContext';
import {
  Activity,
  LogOut,
  Menu,
  X
} from 'lucide-react';

export const TopBar = ({ onToggleMobileMenu, isMobileMenuOpen }) => {
  const { user, logout } = useAuth();

  const getRoleBadge = (role) => {
    switch (role) {
      case ROLES.CLINICIAN:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            Bác Sĩ Lâm Sàng
          </span>
        );
      case ROLES.TECHNICIAN:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
            Kỹ Thuật Viên
          </span>
        );
      case ROLES.CUSTOMER:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
            Bệnh Nhân
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shadow-2xs">
      {/* Left: Mobile Menu Button & Brand Title */}
      <div className="flex items-center space-x-3">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label={isMobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={Boolean(isMobileMenuOpen)}
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        )}

        <div className="w-9 h-9 bg-gradient-to-br from-slate-900 to-cyan-950 rounded-lg flex items-center justify-center text-white shadow-xs border border-cyan-500/20 shrink-0">
          <Activity className="w-5 h-5 text-cyan-400" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight leading-none">
              SMART ORTHOTIC INSOLE
            </h1>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 font-medium line-clamp-1">
            Hệ Thống Phân Tích Dáng Đi & Thiết Kế Lót Giày Y Tế
          </p>
        </div>
      </div>

      {/* Right Controls: User Profile, Role Badge & Logout */}
      <div className="flex items-center space-x-3">
        <div className="hidden sm:block">{getRoleBadge(user?.role)}</div>

        {/* User Card */}
        <div className="hidden md:flex flex-col text-right border-l border-slate-200 pl-3">
          <span className="text-xs font-semibold text-slate-900">{user?.displayName}</span>
          <span className="text-[11px] text-slate-600">{user?.department}</span>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          onClick={logout}
          aria-label="Đăng xuất khỏi hệ thống"
          className="inline-flex items-center space-x-1.5 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition min-h-[38px]"
          title="Đăng xuất"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
};
