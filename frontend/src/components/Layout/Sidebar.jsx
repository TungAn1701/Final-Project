import React, { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Users,
  Footprints,
  UserCheck,
} from 'lucide-react';

export const Sidebar = ({ isOpen = false, onClose }) => {
  const { isCustomer } = useAuth();
  const location = useLocation();

  // Auto-close mobile drawer on route change
  useEffect(() => {
    if (isOpen && onClose) {
      onClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Close mobile drawer on Escape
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

  const navClass = ({ isActive }) =>
    `flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition min-h-[42px] ${
      isActive
        ? 'bg-cyan-700 text-white shadow-xs font-semibold'
        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
    }`;

  const sidebarContent = (
    <aside
      aria-label="Điều hướng chính"
      className="w-64 bg-white border-r border-slate-200 min-h-[calc(100dvh-4rem)] flex flex-col justify-between p-4 shrink-0"
    >
      <div>
        {/* Navigation Section */}
        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-3 mb-2">
          {isCustomer ? 'Cổng Thông Tin Bệnh Nhân' : 'Chức Năng Lâm Sàng'}
        </div>

        <nav className="space-y-1.5" aria-label="Menu chức năng">
          {/* Clinician / Technician Menu */}
          {!isCustomer && (
            <>
              <NavLink to="/patients" className={navClass}>
                {({ isActive }) => (
                  <>
                    <Users
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-200' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span>Hồ Sơ Bệnh Nhân</span>
                  </>
                )}
              </NavLink>

              <NavLink to="/sessions" className={navClass}>
                {({ isActive }) => (
                  <>
                    <Footprints
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-200' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span>Phiên Đo Dáng Đi</span>
                  </>
                )}
              </NavLink>
            </>
          )}

          {/* Customer / Patient Menu */}
          {isCustomer && (
            <NavLink to="/my-profile" className={navClass}>
              {({ isActive }) => (
                <>
                  <UserCheck
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-200' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span>Hồ Sơ & Lịch Sử Đo</span>
                </>
              )}
            </NavLink>
          )}
        </nav>
      </div>

      {/* Clinical Support Footer */}
      <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="font-semibold text-slate-800 text-[11px]">
            Đơn Vị Chỉnh Hình & Y Sinh
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
            Hỗ trợ chuyên môn & theo dõi lót giày y khoa cá nhân hóa
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block">{sidebarContent}</div>

      {/* Mobile Drawer Sidebar */}
      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-50 flex">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
