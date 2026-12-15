import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export const NotFound = () => {
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full glass-card rounded-3xl p-8 text-slate-900">
        <div className="w-12 h-12 bg-teal-50 text-teal-700 border border-teal-200 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900 mb-2">
          404 - Không Tìm Thấy Trang
        </h2>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          Địa chỉ yêu cầu không tồn tại trong hệ thống Smart Orthotic Insole.
        </p>
        <Link
          to="/"
          className="inline-flex items-center px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl text-xs font-bold transition min-h-[42px]"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" /> Quay Lại Trang Chính
        </Link>
      </div>
    </div>
  );
};
