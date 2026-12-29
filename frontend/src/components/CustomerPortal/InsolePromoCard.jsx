import React from 'react';
import { Sparkles, Activity, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';

/**
 * Compact, height-balanced promotional card shown in place of the 2D pressure map
 * when the customer account has not linked/purchased any insole sensor yet.
 */
export const InsolePromoCard = ({ onBuyDevice }) => {
  const highlights = [
    {
      icon: Activity,
      title: 'Phát hiện sớm bàn chân bẹt / vòm cao',
      desc: 'Đo áp lực tại 6 vùng trọng điểm trên gan bàn chân.',
    },
    {
      icon: ShieldCheck,
      title: 'Giảm đau gót, đầu gối & cột sống',
      desc: 'Phân bổ lại tải trọng chuẩn cơ sinh học khi di chuyển.',
    },
    {
      icon: CheckCircle2,
      title: 'Đo không giới hạn trọn đời thiết bị',
      desc: 'Mua phần cứng 1 lần — quét bàn chân (Trái / Phải), hiệu chuẩn và lưu lịch sử hoàn toàn miễn phí.',
    },
  ];

  return (
    <div className="w-full h-full glass-card rounded-3xl overflow-hidden bg-gradient-to-br from-teal-50/80 via-white to-sky-50/60 border border-teal-200/70 flex flex-col justify-between">
      {/* Header matching sibling card rhythm */}
      <div className="px-6 py-4 bg-gradient-to-r from-teal-50/90 via-white to-sky-50/60 border-b border-teal-100/90 flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center space-x-1.5 text-[11px] font-extrabold text-teal-700 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
            <span>Gợi ý từ SoleSense</span>
          </div>
          <h3 className="text-base font-extrabold text-slate-900 leading-snug">
            Vì sao bạn nên có lót giày cảm biến?
          </h3>
        </div>
      </div>

      {/* Body evenly distributed to fit the card frame with zero dead space */}
      <div className="p-6 flex-1 flex flex-col justify-between gap-5">
        <p className="text-xs text-slate-600 leading-relaxed">
          Hiểu đúng phân bố áp lực lòng bàn chân ngay tại nhà để chọn lót giày nâng đỡ chuẩn khớp cho từng bước đi.
        </p>

        <ul className="space-y-3 flex-1 flex flex-col justify-center">
          {highlights.map((item, idx) => {
            const Icon = item.icon;
            return (
              <li
                key={idx}
                className="flex items-start space-x-3 p-3.5 rounded-2xl bg-white/90 border border-slate-200/75 shadow-2xs"
              >
                <span className="p-2 rounded-xl bg-teal-50 text-teal-700 shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-slate-900">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-relaxed">
                    {item.desc}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Compact 3-pill highlight strip */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="py-2.5 px-2 rounded-2xl bg-teal-50/80 border border-teal-100">
            <div className="text-sm font-extrabold font-mono text-teal-800">6 điểm</div>
            <div className="text-[10px] font-semibold text-teal-700/80">Cảm biến FSR</div>
          </div>
          <div className="py-2.5 px-2 rounded-2xl bg-sky-50/80 border border-sky-100">
            <div className="text-sm font-extrabold font-mono text-sky-800">50 Hz</div>
            <div className="text-[10px] font-semibold text-sky-700/80">Thời gian thực</div>
          </div>
          <div className="py-2.5 px-2 rounded-2xl bg-emerald-50/80 border border-emerald-100">
            <div className="text-sm font-extrabold font-mono text-emerald-800">Không giới hạn</div>
            <div className="text-[10px] font-semibold text-emerald-700/80">Lượt đo miễn phí</div>
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-6 py-4 border-t border-teal-100/80 bg-white/70">
        <button
          type="button"
          onClick={onBuyDevice}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-extrabold flex items-center justify-center space-x-2 shadow-sm shadow-teal-600/20 transition cursor-pointer"
        >
          <span>Khám Phá &amp; Mua Thiết Bị</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
