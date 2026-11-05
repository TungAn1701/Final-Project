import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';

export const MyProfile = () => {
  const { user } = useAuth();
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);
  const [customerData, setCustomerData] = useState(null);

  const customerId = user?.customerId || 'CUST-8801';

  useEffect(() => {
    let mounted = true;
    customerApi
      .getCustomerById(customerId)
      .then((data) => {
        if (mounted && data) {
          setCustomerData(data);
        }
      })
      .catch(() => {
        // Fallback to default display values
      });
    return () => {
      mounted = false;
    };
  }, [customerId]);

  const profile = {
    id: customerData?.id || customerId,
    fullName: customerData?.fullName || user?.displayName?.replace('Bệnh nhân: ', '') || 'Lê Hoàng Nam',
    shoeSizeEu: customerData?.shoeSizeEu || 42.0,
    weightKg: customerData?.weightKg || 74.0,
    heightCm: customerData?.heightCm || 175.0,
    medicalNotes:
      customerData?.medicalNotes ||
      'Bàn chân bẹt độ II (Flexible Flatfoot); Đau mỏi vòm gan chân sau khi đi bộ trên 30 phút.',
  };

  const sessions = [
    {
      id: 'SESS-2026-001',
      date: '26/10/2026 09:15',
      activity: 'Đi bộ tự do (50Hz FSR)',
      steps: 42,
      result: 'Vòm bàn chân sập nhẹ, áp lực gót 65 kPa',
      status: 'Đã phân tích',
    },
    {
      id: 'SESS-2026-002',
      date: '28/10/2026 14:30',
      activity: 'Kiểm tra lót chỉnh hình mẫu 1',
      steps: 65,
      result: 'Áp lực phân bố đều, vòm chân được nâng 18mm',
      status: 'Đã hiệu chuẩn',
    },
  ];

  const heightM = (profile.heightCm || 175) / 100;
  const bmi = (profile.weightKg / (heightM * heightM)).toFixed(1);

  const handleOpenSessionHeatmap = (session) => {
    setActiveHeatmapSession(session);
    setIsHeatmapOpen(true);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Patient Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-cyan-950 text-white p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-cyan-500/20">
        <div>
          <div className="inline-flex items-center px-2.5 py-1 bg-white/10 rounded-md text-cyan-300 text-xs font-semibold mb-2">
            Cổng Thông Tin Dành Cho Bệnh Nhân
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Xin chào, {profile.fullName}</h2>
          <p className="text-xs text-slate-300 mt-1">
            Mã bệnh nhân: <span className="font-mono text-white font-bold tabular-nums">{profile.id}</span> • Theo dõi sức khỏe bàn chân & tiến độ điều chỉnh lót giày
          </p>
        </div>

        <div className="bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-400/25 text-xs">
          <div className="text-[11px] text-slate-300">Trạng Thái Hồ Sơ</div>
          <div className="font-semibold text-emerald-400 mt-0.5">Đã Xác Thực Y Tế</div>
        </div>
      </div>

      {/* Patient Biometric & Foot Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-semibold text-slate-600 block">Cỡ Giày Chuẩn EU</span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
            {profile.shoeSizeEu}
          </span>
          <span className="text-[11px] text-slate-500">Độ dài bàn chân ~ 26.5 cm</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-semibold text-slate-600 block">Chiều Cao & Cân Nặng</span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
            {profile.heightCm} <span className="text-sm font-normal text-slate-500">cm</span> / {profile.weightKg} <span className="text-sm font-normal text-slate-500">kg</span>
          </span>
          <span className="text-[11px] text-slate-500">Tải trọng nén dáng đi</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-semibold text-slate-600 block">Chỉ Số Thể Trọng BMI</span>
          <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
            {bmi}
          </span>
          <span className="text-[11px] text-emerald-700 font-medium">Mức cân đối chuẩn y khoa</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-semibold text-slate-600 block">Tình Trạng Bàn Chân</span>
          <span className="text-sm font-bold text-slate-900 mt-2 block leading-tight">
            Bàn chân bẹt độ II
          </span>
          <span className="text-[11px] text-amber-700 font-semibold mt-1 block">Cần nâng vòm medial</span>
        </div>
      </div>

      {/* Recommended Orthotic Insole Specification */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Chỉ Định Cấu Hình Lót Giày Y Tế Cá Nhân Hóa (Doctor&apos;s Prescription)
          </h3>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-800 font-semibold border border-cyan-200">
            Phù Hợp Với Dáng Đi
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block mb-1">Độ Cao Vòm Lót (Arch Support)</span>
            <span className="text-lg font-bold text-cyan-700 font-mono tabular-nums">18.5 mm</span>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Hỗ trợ nâng vòm gan chân giữa, phân bổ đều áp lực sang phần gót và xương ngón chân.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block mb-1">Độ Cứng Vật Liệu (Insole Hardness)</span>
            <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">TPU Shore 92A</span>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Độ đàn hồi cơ học chịu lực tối ưu cho bệnh nhân có cân nặng 74kg khi đi bộ hàng ngày.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block mb-1">Đệm Giảm Chấn Gót (Heel Cup)</span>
            <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">PORON® 4mm</span>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Hấp thụ 90% lực phản hồi mặt đất, giảm sốc truyền lên khớp gối và cột sống thắt lưng.
            </p>
          </div>
        </div>
      </div>

      {/* Gait Session Progress Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Lịch Sử Kiểm Tra Dáng Đi Định Kỳ
          </h3>
          <span className="text-xs text-slate-600">Được đo bởi Bác sĩ tại phòng khám</span>
        </div>

        <div className="divide-y divide-slate-200 text-xs">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-cyan-50/20 transition"
            >
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{s.id}</span>
                  <span className="text-slate-300" aria-hidden="true">•</span>
                  <span className="text-slate-600 tabular-nums">
                    {s.date}
                  </span>
                </div>
                <div className="font-semibold text-slate-900 tabular-nums">
                  {s.activity} ({s.steps} bước đo)
                </div>
                <div className="text-xs text-slate-600">{s.result}</div>
              </div>

              <div className="flex items-center space-x-2.5">
                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                  {s.status}
                </span>

                <button
                  type="button"
                  onClick={() => handleOpenSessionHeatmap(s)}
                  className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-700 hover:bg-cyan-800 text-white transition min-h-[34px] whitespace-nowrap"
                >
                  Xem Bản Đồ 2D
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive 2D Foot Pressure Heatmap Modal for Patient */}
      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={[]}
      />
    </div>
  );
};
