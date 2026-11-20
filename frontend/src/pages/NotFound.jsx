import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export const NotFound = () => {
  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full glass-card rounded-3xl border border-white/15 p-8 text-[#F8FAFC]">
        <div className="w-12 h-12 bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold font-mono text-[#F8FAFC] mb-2">
          404 // KHÔNG TÌM THẤY TRANG
        </h2>
        <p className="text-sm text-[#94A3B8] mb-6 leading-relaxed">
          Địa chỉ yêu cầu không tồn tại trong hệ thống INSOLE.VERIFY Telemetry Platform.
        </p>
        <Link
          to="/"
          className="inline-flex items-center px-4 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-[#0F172A] rounded-xl text-xs font-mono font-bold transition min-h-[42px]"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5 stroke-[2.5]" aria-hidden="true" /> Quay Lại Bảng Điều Khiển
        </Link>
      </div>
    </div>
  );
};
