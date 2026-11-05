import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export const NotFound = () => {
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
        <div className="w-12 h-12 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">404 - Không Tìm Thấy Trang</h2>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          Địa chỉ yêu cầu không tồn tại trong hệ thống Smart Orthotic Insole Platform.
        </p>
        <Link
          to="/patients"
          className="inline-flex items-center px-4 py-2.5 bg-cyan-700 text-white rounded-lg text-xs font-semibold hover:bg-cyan-800 transition min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" /> Quay Lại Bảng Điều Khiển
        </Link>
      </div>
    </div>
  );
};
