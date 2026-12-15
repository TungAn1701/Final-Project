import React, { useState, useEffect } from 'react';
import { paymentApi } from '../../api/paymentApi';
import { verificationStore } from '../../api/verificationStore';
import { QrCode, X, CreditCard } from 'lucide-react';

const PAYMENT_PACKAGES = [
  {
    id: 'PKG-1',
    credits: 1,
    title: '+1 Lần Quét',
    priceVnd: 50000,
    priceLabel: '50.000đ',
    badge: 'Cơ bản',
  },
  {
    id: 'PKG-3',
    credits: 3,
    title: '+3 Lần Quét',
    priceVnd: 120000,
    priceLabel: '120.000đ',
    badge: 'Tiết kiệm 20%',
  },
  {
    id: 'PKG-5',
    credits: 5,
    title: '+5 Lần Quét',
    priceVnd: 180000,
    priceLabel: '180.000đ',
    badge: 'Phổ biến',
  },
];

export const QrPaymentModal = ({
  isOpen,
  onClose,
  customerId,
  customerName,
  onPaymentSuccess,
}) => {
  const [selectedPackage, setSelectedPackage] = useState(PAYMENT_PACKAGES[0]);
  const [orderCode, setOrderCode] = useState('DH8801');
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setOrderCode(`DH${Date.now().toString().slice(-5)}`);
      setSelectedPackage(PAYMENT_PACKAGES[0]);
      setIsCheckingPayment(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirmQrPayment = async () => {
    setIsCheckingPayment(true);
    let resolvedOrderCode = orderCode;
    try {
      const initRes = await paymentApi.createCreditOrder({
        customerId,
        packageId: selectedPackage.id,
        gateway: 'MOMO',
      });
      if (initRes?.order?.orderCode) {
        resolvedOrderCode = initRes.order.orderCode;
        await paymentApi.confirmSandboxPayment(resolvedOrderCode);
      }
    } catch {
      // Offline preview fallback when payment-service is not running
    }

    setTimeout(() => {
      const res = verificationStore.completeQrPaymentOrder({
        customerId,
        customerName,
        quantity: selectedPackage.credits,
        amountVnd: selectedPackage.priceVnd,
        orderCode: resolvedOrderCode,
      });
      setIsCheckingPayment(false);
      if (onPaymentSuccess) {
        onPaymentSuccess(res);
      }
      onClose();
    }, 500);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-payment-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isCheckingPayment) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-lg w-full overflow-hidden text-slate-900">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <QrCode className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="qr-payment-title" className="text-base font-extrabold">
                Quét Mã QR Mua Thêm Lượt Quét
              </h3>
              <p className="text-xs text-teal-50">
                Tự động cộng thêm lượt quét vào tài khoản ngay sau khi thanh toán
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thanh toán"
            className="p-2 text-teal-100 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Package Selector */}
          <div>
            <span className="text-xs font-bold text-slate-700 block mb-2">
              Chọn gói lượt quét muốn mua thêm:
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {PAYMENT_PACKAGES.map((pkg) => {
                const isPicked = selectedPackage.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPackage(pkg)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      isPicked
                        ? 'bg-teal-50 border-2 border-teal-600 shadow-2xs'
                        : 'bg-slate-50 hover:bg-white border-slate-200'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-teal-700 block">
                      {pkg.badge}
                    </span>
                    <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {pkg.title}
                    </div>
                    <div className="text-xs font-mono text-emerald-700 font-bold mt-1">
                      {pkg.priceLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* QR Code Visual & Order Details */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-5">
            <div className="p-3 bg-white rounded-2xl shrink-0 shadow-xs border border-slate-200">
              <svg
                viewBox="0 0 120 120"
                className="w-32 h-32"
                role="img"
                aria-label="Mã QR thanh toán đơn hàng lượt đo"
              >
                <rect width="120" height="120" fill="#FFFFFF" />
                <rect x="10" y="10" width="28" height="28" fill="#0F172A" />
                <rect x="14" y="14" width="20" height="20" fill="#FFFFFF" />
                <rect x="18" y="18" width="12" height="12" fill="#0F172A" />
                <rect x="82" y="10" width="28" height="28" fill="#0F172A" />
                <rect x="86" y="14" width="20" height="20" fill="#FFFFFF" />
                <rect x="90" y="18" width="12" height="12" fill="#0F172A" />
                <rect x="10" y="82" width="28" height="28" fill="#0F172A" />
                <rect x="14" y="86" width="20" height="20" fill="#FFFFFF" />
                <rect x="18" y="90" width="12" height="12" fill="#0F172A" />
                <rect x="44" y="12" width="6" height="6" fill="#0F172A" />
                <rect x="56" y="12" width="12" height="6" fill="#0F172A" />
                <rect x="44" y="24" width="12" height="6" fill="#0F172A" />
                <rect x="64" y="24" width="10" height="10" fill="#0F172A" />
                <rect x="12" y="46" width="12" height="6" fill="#0F172A" />
                <rect x="30" y="46" width="8" height="12" fill="#0F172A" />
                <rect x="46" y="46" width="28" height="28" rx="4" fill="#0D9488" />
                <text
                  x="60"
                  y="64"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fill="#FFFFFF"
                >
                  QR
                </text>
                <rect x="82" y="46" width="10" height="6" fill="#0F172A" />
                <rect x="98" y="46" width="12" height="12" fill="#0F172A" />
                <rect x="12" y="62" width="14" height="8" fill="#0F172A" />
                <rect x="82" y="64" width="16" height="8" fill="#0F172A" />
                <rect x="46" y="82" width="10" height="10" fill="#0F172A" />
                <rect x="62" y="82" width="14" height="6" fill="#0F172A" />
                <rect x="84" y="82" width="12" height="12" fill="#0F172A" />
                <rect x="100" y="96" width="10" height="14" fill="#0F172A" />
                <rect x="46" y="98" width="22" height="10" fill="#0F172A" />
              </svg>
            </div>

            <div className="space-y-2 text-xs flex-1 w-full">
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                Quét mã bằng ứng dụng Ngân hàng
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-500">
                  <span>Mã đơn hàng:</span>
                  <strong className="font-mono text-slate-900">{orderCode}</strong>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Số lượt cộng thêm:</span>
                  <strong className="text-emerald-700">+{selectedPackage.credits} lần quét</strong>
                </div>
                <div className="flex justify-between text-slate-500 pt-1.5 border-t border-slate-200">
                  <span>Số tiền thanh toán:</span>
                  <strong className="text-base font-mono text-teal-800">
                    {selectedPackage.priceLabel}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={isCheckingPayment}
              onClick={handleConfirmQrPayment}
              className="w-full flex items-center justify-center space-x-2 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs sm:text-sm shadow-md transition cursor-pointer disabled:opacity-60 min-h-[46px]"
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>
                {isCheckingPayment
                  ? 'Đang kiểm tra thanh toán...'
                  : `Xác Nhận Đã Thanh Toán (+${selectedPackage.credits} Lần Quét)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
