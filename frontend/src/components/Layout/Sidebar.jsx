import React, { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Users,
  Footprints,
  Activity,
  ShoppingBag,
  PanelLeftClose,
  PanelLeft,
  Sparkles,
} from 'lucide-react';

export const Sidebar = ({
  isCollapsed = false,
  isMobileOpen = false,
  onCloseMobile,
  onToggleCollapse,
}) => {
  const { isCustomer } = useAuth();
  const location = useLocation();

  // Close mobile drawer on route change
  useEffect(() => {
    if (isMobileOpen && onCloseMobile) {
      onCloseMobile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onCloseMobile) {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const navItemClass = ({ isActive }) =>
    `flex items-center space-x-3 px-3.5 py-3 rounded-2xl text-xs font-extrabold transition-all duration-200 group relative ${
      isActive
        ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/20'
        : 'text-slate-600 hover:text-teal-900 hover:bg-teal-50/80'
    } ${isCollapsed ? 'justify-center px-0' : ''}`;

  const renderNavLinks = () => {
    if (isCustomer) {
      return (
        <>
          <NavLink
            to="/my-profile"
            className={navItemClass}
            title={isCollapsed ? 'Hồ sơ của tôi' : undefined}
          >
            <Footprints className="w-5 h-5 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span className="truncate">Hồ sơ của tôi</span>}
          </NavLink>

          <NavLink
            to="/my-scan"
            className={navItemClass}
            title={isCollapsed ? 'Quét cảm biến' : undefined}
          >
            <Activity className="w-5 h-5 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span className="truncate">Quét cảm biến</span>}
          </NavLink>

          <NavLink
            to="/buy-device"
            className={navItemClass}
            title={isCollapsed ? 'Mua thiết bị' : undefined}
          >
            <ShoppingBag className="w-5 h-5 shrink-0" aria-hidden="true" />
            {!isCollapsed && (
              <div className="flex items-center justify-between w-full">
                <span className="truncate">Mua Thiết Bị</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider shrink-0">
                  Mới
                </span>
              </div>
            )}
          </NavLink>
        </>
      );
    }

    return (
      <>
        <NavLink
          to="/patients"
          className={navItemClass}
          title={isCollapsed ? 'Người Mua & Thiết Bị' : undefined}
        >
          <Users className="w-5 h-5 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span className="truncate">Người Mua & Thiết Bị</span>}
        </NavLink>

        <NavLink
          to="/sessions"
          className={navItemClass}
          title={isCollapsed ? 'Phiên Đo & Thiết Bị' : undefined}
        >
          <Activity className="w-5 h-5 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span className="truncate">Phiên Đo &amp; Thiết Bị</span>}
        </NavLink>
      </>
    );
  };

  return (
    <>
      {/* 1. DESKTOP PERMANENT COLLAPSIBLE SIDEBAR */}
      <aside
        className={`hidden lg:flex flex-col justify-between bg-white border-r border-teal-100 transition-all duration-300 ease-in-out shrink-0 select-none ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
        aria-label="Menu điều hướng chính"
      >
        <div className="p-4 space-y-6">
          {/* Header Label */}
          {!isCollapsed && (
            <div className="px-2 pt-2 flex items-center justify-between">
              <span className="text-[10px] font-black text-teal-800 uppercase tracking-widest block">
                {isCustomer ? 'DANH MỤC KHÁCH HÀNG' : 'HỆ THỐNG QUẢN TRỊ'}
              </span>
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            </div>
          )}

          {/* Navigation Items */}
          <nav className="space-y-1.5" aria-label="Menu chức năng">
            {renderNavLinks()}
          </nav>
        </div>

        {/* Footer Toggle Button */}
        <div className="p-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`w-full py-2.5 px-3 rounded-xl text-slate-500 hover:text-teal-800 hover:bg-teal-50 transition cursor-pointer flex items-center gap-2.5 text-xs font-bold ${
              isCollapsed ? 'justify-center' : ''
            }`}
            title={isCollapsed ? 'Mở rộng thanh menu' : 'Thu gọn thanh menu'}
            aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            {isCollapsed ? (
              <PanelLeft className="w-5 h-5 text-teal-700" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 text-slate-400 group-hover:text-teal-700" />
                <span>Thu gọn menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* 2. MOBILE SLIDE-OVER DRAWER */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng di động"
        >
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside className="relative z-50 w-72 bg-white border-r border-teal-100 min-h-dvh flex flex-col justify-between p-5 shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-black text-teal-800 uppercase tracking-wider">
                  {isCustomer ? 'DANH MỤC KHÁCH HÀNG' : 'HỆ THỐNG QUẢN TRỊ'}
                </span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  aria-label="Đóng menu"
                >
                  <PanelLeftClose className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-2" aria-label="Menu di động">
                {renderNavLinks()}
              </nav>
            </div>

            <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400 text-center">
              SoleSense Platform • 2026
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
