import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Footprints,
  LogOut,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react';

export const TopBar = ({
  onToggleSidebar,
  isSidebarCollapsed,
}) => {
  const { user, isCustomer, logout } = useAuth();

  const cleanCustomerName =
    user?.displayName?.replace('Khách hàng: ', '')?.replace('Bệnh nhân: ', '') ||
    user?.username ||
    'Khách hàng';

  return (
    <header className="h-[4.25rem] bg-white/90 backdrop-blur-xl border-b border-teal-100 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shadow-2xs">
      {/* Left: Sidebar Toggle Button + Clean Brand Identity */}
      <div className="flex items-center space-x-3 sm:space-x-4">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={
              isSidebarCollapsed
                ? 'Mở rộng thanh menu bên'
                : 'Thu gọn thanh menu bên'
            }
            className="p-2 rounded-xl text-slate-600 hover:text-teal-900 hover:bg-teal-50 transition min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer border border-slate-200/60"
            title={
              isSidebarCollapsed ? 'Mở rộng menu bên' : 'Ẩn/Thu gọn menu bên'
            }
          >
            {isSidebarCollapsed ? (
              <PanelLeft className="w-5 h-5 text-teal-700" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-5 h-5 text-slate-600" aria-hidden="true" />
            )}
          </button>
        )}

        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-sm shadow-teal-500/25 shrink-0">
            <Footprints className="w-5 h-5 text-white" aria-hidden="true" />
          </div>

          <div>
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight leading-none">
              Smart Orthotic Insole
            </h1>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
              {isCustomer
                ? 'Đo thông số bàn chân & cấu hình lót giày cá nhân'
                : 'Quản lý người mua, thiết bị cảm biến & phiên đo'}
            </p>
          </div>
        </div>
      </div>

      {/* Right: Customer Name & Logout Button */}
      <div className="flex items-center space-x-3">
        <div className="hidden sm:flex flex-col text-right pr-1">
          <span className="text-xs font-bold text-slate-900">
            {isCustomer ? cleanCustomerName : user?.displayName}
          </span>
          {!isCustomer && (
            <span className="text-[11px] text-teal-700 font-semibold">Quản trị viên</span>
          )}
        </div>

        <button
          type="button"
          onClick={logout}
          aria-label="Đăng xuất"
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 border border-slate-200/90 hover:border-rose-200 rounded-xl transition cursor-pointer min-h-[40px]"
          title="Đăng xuất"
        >
          <LogOut className="w-4 h-4 text-rose-600" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </header>
  );
};
