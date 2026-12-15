import React, { useState } from 'react';
import {
  Check,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  Footprints,
} from 'lucide-react';

const SYMPTOMS = [
  {
    id: 'uneven_sole',
    title: 'Đế giày mòn lệch một bên',
    hint: 'Mòn nhanh bất thường ở mép trong hoặc mép ngoài gót giày.',
  },
  {
    id: 'heel_pain',
    title: 'Đứng lâu hay đau vùng gót',
    hint: 'Căng tức lòng bàn chân hoặc nhức gót sau khi đi bộ nhiều.',
  },
  {
    id: 'flat_wetprint',
    title: 'Dấu chân ướt in bẹt sát sàn',
    hint: 'Hầu như không thấy phần lõm cong ở vòm giữa bàn chân.',
  },
  {
    id: 'knee_back_ache',
    title: 'Mỏi gối / thắt lưng cuối ngày',
    hint: 'Vòm chân giảm chấn kém truyền xung lực ngược lên khớp.',
  },
];

/**
 * Interactive 10-second self-check diagnostic card shown when a user has 0 scans.
 * Replaces mock fallback metrics without repeating hardware sales ads.
 */
export const FootSelfCheckCard = ({
  hasDevice = false,
  onAction,
  actionLabel,
  headerRight = null,
  embedded = false,
}) => {
  const [selectedIds, setSelectedIds] = useState([]);

  const toggleSymptom = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const count = selectedIds.length;

  const getAssessment = () => {
    if (count === 0) {
      return {
        tone: 'bg-slate-50 border-slate-200 text-slate-600',
        iconColor: 'text-teal-600',
        message:
          'Chọn 1 hoặc nhiều dấu hiệu bạn thường gặp để xem đánh giá nhanh nguy cơ lệch phân bổ áp lực bàn chân.',
        showAction: false,
      };
    }
    if (count === 1) {
      return {
        tone: 'bg-amber-50/80 border-amber-200 text-amber-900',
        iconColor: 'text-amber-600',
        message:
          'Bạn có 1/4 dấu hiệu cần lưu ý — một lần đo 6 điểm FSR (30 giây) sẽ giúp kiểm tra sớm độ cân bằng vòm chân.',
        showAction: true,
      };
    }
    return {
      tone: 'bg-rose-50/80 border-rose-200 text-rose-900',
      iconColor: 'text-rose-600',
      message: `Bạn có ${count}/4 dấu hiệu lệch áp lực gan bàn chân — nên đo chính xác chỉ số vòm (AI) để chọn đệm nâng vòm phù hợp.`,
      showAction: true,
    };
  };

  const assessment = getAssessment();
  const resolvedActionLabel =
    actionLabel ||
    (hasDevice ? 'Bắt Đầu Quét Kiểm Tra Ngay' : 'Xem Bộ Lót Cảm Biến Phù Hợp');

  const gridClass = embedded
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs'
    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs';

  const content = (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex items-center space-x-2.5">
          <Footprints className="w-5 h-5 text-teal-600 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Tự Kiểm Tra Nhanh: Bàn Chân Bạn Có Đang Cảnh Báo?
            </h3>
            <p className="text-xs text-slate-500">
              Chạm chọn các dấu hiệu quen thuộc (10 giây) trước khi thực hiện lần đo đầu tiên
            </p>
          </div>
        </div>
        {headerRight}
      </div>

      {/* 4 Interactive Symptom Cards */}
      <div className={gridClass} role="group" aria-label="Danh sách dấu hiệu cảnh báo bàn chân">
        {SYMPTOMS.map((item) => {
          const checked = selectedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => toggleSymptom(item.id)}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-start space-x-2.5 ${
                checked
                  ? 'bg-teal-50/80 border-teal-500 ring-1 ring-teal-500/30 shadow-2xs'
                  : 'bg-slate-50/80 hover:bg-white border-slate-200 hover:border-teal-300'
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-lg flex items-center justify-center shrink-0 border transition ${
                  checked
                    ? 'bg-teal-600 border-teal-600 text-white'
                    : 'bg-white border-slate-300 text-transparent'
                }`}
                aria-hidden="true"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
              <div className="space-y-1">
                <div
                  className={`font-extrabold leading-snug ${
                    checked ? 'text-teal-950' : 'text-slate-800'
                  }`}
                >
                  {item.title}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {item.hint}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Personalized Dynamic Feedback Bar */}
      <div
        className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${assessment.tone}`}
      >
        <div className="flex items-start space-x-2.5">
          {count >= 2 ? (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${assessment.iconColor}`}
              aria-hidden="true"
            />
          ) : (
            <Sparkles
              className={`w-4 h-4 shrink-0 mt-0.5 ${assessment.iconColor}`}
              aria-hidden="true"
            />
          )}
          <span className="font-semibold leading-relaxed">{assessment.message}</span>
        </div>

        {assessment.showAction && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shrink-0 transition cursor-pointer shadow-2xs"
          >
            <span>{resolvedActionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return <div className="glass-card rounded-3xl p-6">{content}</div>;
};
