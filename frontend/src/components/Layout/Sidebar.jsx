import React, { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Users,
  KeyRound,
  Cpu,
  Lock,
} from 'lucide-react';

export const Sidebar = ({ isOpen = false, onClose }) => {
  const { isCustomer } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (isOpen && onClose) {
      onClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const navClass = ({ isActive }) =>
    `flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-mono font-semibold transition min-h-[44px] ${
      isActive
        ? 'bg-[#22C55E] text-[#0F172A] font-bold'
        : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
    }`;

  return (
    <div
      className="fixed inset-0 z-40 lg:hidden flex"
      role="dialog"
      aria-modal="true"
      aria-label="Menu điều hướng di động"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-50 w-72 bg-[#0F172A] border-r border-white/10 min-h-dvh flex flex-col justify-between p-5">
        <div className="space-y-4">
          <div className="text-[11px] font-mono font-bold text-[#22C55E] uppercase tracking-wider px-2">
            {isCustomer ? 'PORTAL KHÁCH HÀNG' : 'BẢNG ĐIỀU KHIỂN ADMIN'}
          </div>
          <nav className="space-y-1.5" aria-label="Menu di động">
            {!isCustomer ? (
              <>
                <NavLink to="/patients" className={navClass}>
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>01. Người Mua & Cảm Biến</span>
                </NavLink>
                <NavLink to="/sessions" className={navClass}>
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>02. Cấp Mã 1 Lần & Sổ Cái</span>
                </NavLink>
              </>
            ) : (
              <NavLink to="/my-profile" className={navClass}>
                <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Trạm Đo Cảm Biến & Mã 1 Lần</span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1B2336] border border-white/10 text-xs text-[#94A3B8]">
          <div className="flex items-center space-x-1.5 font-mono font-bold text-[#22C55E] text-[11px]">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>SHA-256 ONE-TIME VERIFY</span>
          </div>
          <p className="text-[11px] mt-1 leading-relaxed">
            Mỗi mã lượt đo tự động vô hiệu hóa sau khi hoàn tất phiên đo.
          </p>
        </div>
      </aside>
    </div>
  );
};
