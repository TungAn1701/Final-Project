import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { paymentApi } from '../../api/paymentApi';
import { verificationStore, getSensorShortCode } from '../../api/verificationStore';
import {
  Cpu,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Zap,
  ShoppingBag,
  Footprints,
  Activity,
  X,
  Plus,
  Minus,
  Truck,
  PackageCheck,
  CreditCard,
  Smartphone,
  Ruler,
  FileText,
} from 'lucide-react';

const STRIPE_CHECK_ATTEMPTS = 6;
const STRIPE_CHECK_DELAY_MS = 2000;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  'Không kết nối được tới máy chủ thanh toán. Đơn hàng chưa được thanh toán, vui lòng thử lại sau.';

export const BuyDevice = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const returnedOrder = searchParams.get('order');
  const stripeResult = searchParams.get('stripe');
  const { user } = useAuth();

  const customerId = user?.customerId || 'CUST-NEW';
  const customerName =
    user?.displayName?.replace('Khách hàng: ', '')?.replace('Bệnh nhân: ', '') ||
    user?.username ||
    'Khách hàng';

  // Order configuration
  const [selectedSize, setSelectedSize] = useState('M'); // 'S' | 'M' | 'L'
  const [quantity, setQuantity] = useState(1);
  const unitPrice = 1890000;

  // Shipping form
  const [fullName, setFullName] = useState(customerName);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Payment Modal state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [orderCode, setOrderCode] = useState('');
  const [selectedGateway, setSelectedGateway] = useState('MOMO'); // 'MOMO' | 'STRIPE'
  const [paymentError, setPaymentError] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Success state
  const [purchasedDevices, setPurchasedDevices] = useState([]);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  // Return from Stripe: '' | 'checking' | 'pending' | 'cancelled' | 'error'
  const [stripeStatus, setStripeStatus] = useState('');
  const [stripeMessage, setStripeMessage] = useState('');
  const [stripeCheckRound, setStripeCheckRound] = useState(0);

  const totalPrice = unitPrice * quantity;

  const showPaidOrder = (order, devices) => {
    const newCodes = new Set(devices.map((d) => d.sensorCode));
    const knownDevices = verificationStore
      .getSensorsByCustomerId(customerId)
      .filter((d) => !newCodes.has(d.sensorCode));
    verificationStore.syncDevicesFromBackend(
      customerId,
      [...devices, ...knownDevices],
      customerName
    );
    setIsPaymentOpen(false);
    setPurchasedDevices(devices);
    setDeliveryAddress(order?.shippingAddress || '');
    setIsSuccessModalOpen(true);
  };

  // Back from Stripe's page: the server asks Stripe for the result, no confirmation click needed
  useEffect(() => {
    if (!returnedOrder || !stripeResult) return undefined;
    let cancelled = false;

    const checkPayment = async () => {
      setStripeStatus('checking');
      const attempts = stripeResult === 'cancel' ? 1 : STRIPE_CHECK_ATTEMPTS;
      try {
        for (let i = 0; i < attempts; i += 1) {
          const result = await paymentApi.verifyStripePayment(returnedOrder);
          if (cancelled) return;
          if (result.paid) {
            setStripeStatus('');
            showPaidOrder(result.order, result.devices || []);
            setSearchParams({}, { replace: true });
            return;
          }
          if (result.expired) break;
          if (i < attempts - 1) {
            await new Promise((resolve) => setTimeout(resolve, STRIPE_CHECK_DELAY_MS));
            if (cancelled) return;
          }
        }
        setStripeStatus(stripeResult === 'cancel' ? 'cancelled' : 'pending');
      } catch (error) {
        if (cancelled) return;
        setStripeMessage(
          error?.response?.data?.message || 'Không kết nối được tới máy chủ để kiểm tra thanh toán.'
        );
        setStripeStatus('error');
      }
    };

    checkPayment();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnedOrder, stripeResult, stripeCheckRound]);

  const goToStripe = async (code) => {
    setIsProcessingPayment(true);
    setPaymentError('');
    try {
      const result = await paymentApi.startStripeCheckout(code);
      if (result.paid) {
        setStripeStatus('');
        showPaidOrder(result.order, result.devices || []);
        setSearchParams({}, { replace: true });
      } else {
        window.location.assign(result.checkoutUrl);
        return;
      }
    } catch (error) {
      const message = getErrorMessage(error);
      setPaymentError(message);
      if (stripeStatus) {
        setStripeMessage(message);
        setStripeStatus('error');
      }
    }
    setIsProcessingPayment(false);
  };

  const SIZES = [
    {
      id: 'S',
      label: 'Size S (EU 36 - 38)',
      cm: '22.5 – 24.0 cm',
      desc: 'Phù hợp chân nhỏ, thiếu niên & nữ giới',
    },
    {
      id: 'M',
      label: 'Size M (EU 39 - 42)',
      cm: '24.5 – 26.5 cm',
      desc: 'Kích cỡ tiêu chuẩn phổ biến nhất',
      popular: true,
    },
    {
      id: 'L',
      label: 'Size L (EU 43 - 45)',
      cm: '27.0 – 28.5 cm',
      desc: 'Phù hợp chân to & cỡ giày lớn',
    },
  ];

  const handleOpenPayment = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!fullName.trim()) {
      setFormError('Vui lòng nhập họ và tên người nhận thiết bị.');
      return;
    }

    const phoneRegex = /^0\d{9}$/;
    if (!phoneRegex.test(phoneNumber.trim())) {
      setFormError('Số điện thoại nhận hàng phải có đúng 10 chữ số và bắt đầu bằng số 0.');
      return;
    }

    if (!shippingAddress.trim() || shippingAddress.trim().length < 6) {
      setFormError('Vui lòng nhập địa chỉ giao hàng cụ thể (tối thiểu 6 ký tự).');
      return;
    }

    setIsProcessingPayment(true);
    try {
      const initRes = await paymentApi.createDeviceOrder({
        customerId,
        deviceSize: selectedSize,
        quantity,
        gateway: selectedGateway,
        recipientName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        shippingAddress: shippingAddress.trim(),
        notes: notes.trim(),
      });
      setOrderCode(initRes.order.orderCode);
      setPaymentError('');
      setIsPaymentOpen(true);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // MoMo is still simulated by payment-service; Stripe orders go through goToStripe
  const handleConfirmPayment = async () => {
    setIsProcessingPayment(true);
    setPaymentError('');
    try {
      const fulfilled = await paymentApi.confirmSandboxPayment(orderCode);
      showPaidOrder(fulfilled.order, fulfilled.newlyIssuedDevices || []);
    } catch (error) {
      setPaymentError(getErrorMessage(error));
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {stripeStatus && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-2xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            stripeStatus === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : stripeStatus === 'checking'
                ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {stripeStatus === 'checking' && (
              <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin shrink-0" />
            )}
            <span className="font-semibold">
              {stripeStatus === 'checking' && `Đang kiểm tra kết quả thanh toán đơn #${returnedOrder} với Stripe...`}
              {stripeStatus === 'cancelled' && `Đơn #${returnedOrder} chưa được thanh toán. Bạn có thể thanh toán lại bất cứ lúc nào.`}
              {stripeStatus === 'pending' && `Stripe chưa ghi nhận thanh toán cho đơn #${returnedOrder}.`}
              {stripeStatus === 'error' && stripeMessage}
            </span>
          </div>
          {stripeStatus !== 'checking' && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStripeCheckRound((n) => n + 1)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
              >
                Kiểm tra lại
              </button>
              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={() => goToStripe(returnedOrder)}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Thanh toán lại
              </button>
            </div>
          )}
        </div>
      )}

      {/* Top Banner */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-white via-teal-50/50 to-emerald-50/40 border border-teal-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-100/80 text-teal-900 border border-teal-200 text-xs font-extrabold">
            <Sparkles className="w-4 h-4 text-teal-700" />
            <span>Phần Cứng Độc Quyền SoleSense AI</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-slate-900">
            Đặt Mua Bộ Thiết Bị Cảm Biến Áp Lực Bàn Chân
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed font-normal">
            Thiết bị cảm biến màng mỏng FSR 6 điểm theo sơ đồ 1-3-1-1, kết nối không dây BLE 50Hz. Khi hoàn tất thanh toán, hệ thống sẽ tự động cấp một mã thiết bị mới gắn thẳng vào tài khoản của bạn để bắt đầu đo áp lực ngay lập tức.
          </p>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 sm:border-l border-teal-100 pt-4 sm:pt-0 sm:pl-6 shrink-0">
          <span className="text-xs text-slate-500 uppercase tracking-wider font-extrabold">
            Giá trọn bộ
          </span>
          <span className="text-2xl sm:text-3xl font-black font-mono text-teal-800 mt-0.5">
            {unitPrice.toLocaleString('vi-VN')}đ
          </span>
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold mt-2">
            ✓ Quét không giới hạn trọn đời
          </span>
        </div>
      </div>

      {/* Main Form & Product Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Hardware Product Highlights & Size Selector */}
        <div className="lg:col-span-7 glass-card rounded-3xl p-6 sm:p-7 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                <Cpu className="w-5 h-5 text-teal-700" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  1. Chi Tiết Thiết Bị Phần Cứng
                </h2>
                <p className="text-xs text-slate-500">
                  Thiết bị cảm biến đo áp lực bàn chân tại nhà siêu mỏng, sử dụng cho mọi đôi giày
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold font-mono">
              Sẵn Hàng
            </span>
          </div>

          {/* Hardware Feature Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="font-extrabold text-slate-900 block flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-teal-600" />
                Màng Cảm Biến FSR 6 Điểm
              </span>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Độ dày siêu mỏng dưới 0.4mm, dải lực từ 10 kPa đến 500 kPa đo chính xác từng bước chân.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="font-extrabold text-slate-900 block flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-teal-600" />
                Bộ Vi Điều Khiển BLE 50Hz
              </span>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Truyền tín hiệu không dây theo thời gian thực về trình duyệt, pin sạc dùng 7 ngày.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="font-extrabold text-slate-900 block flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                Cấp Mã Tự Động Trong Nick
              </span>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Mã thiết bị phần cứng được hệ thống tự động gán thẳng vào tài khoản của bạn ngay khi mua.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="font-extrabold text-slate-900 block flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-teal-600" />
                Miễn Phí Giao Hàng Toàn Quốc
              </span>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Đóng gói bảo mật, giao tận nơi trong 2-3 ngày làm việc trên toàn quốc.
              </p>
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-slate-800">
                Chọn kích cỡ màng cảm biến theo cỡ chân của bạn:
              </label>
              <div className="flex items-center space-x-3">
                <span className="text-xs text-teal-700 font-bold">
                  Đang chọn: Size {selectedSize}
                </span>
                <a
                  href="#size-guide-section"
                  className="text-xs text-amber-700 hover:text-amber-800 font-bold underline flex items-center gap-1"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Mẹo đo chân bằng giấy A4 ↓</span>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SIZES.map((size) => {
                const isSelected = selectedSize === size.id;
                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => setSelectedSize(size.id)}
                    className={`p-4 rounded-2xl border text-left transition cursor-pointer relative ${
                      isSelected
                        ? 'bg-teal-50/70 border-2 border-teal-600 shadow-sm'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    {size.popular && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[9px] font-black uppercase">
                        Phổ biến
                      </span>
                    )}
                    <span className="text-sm font-extrabold text-slate-900 block font-mono">
                      {size.label}
                    </span>
                    <span className="text-[11px] font-bold text-teal-800 block mt-0.5 font-mono">
                      Dài chân: {size.cm}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1 block leading-relaxed">
                      {size.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity selector */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <div>
              <span className="text-xs font-bold text-slate-700 block">Số lượng bộ thiết bị:</span>
              <span className="text-[11px] text-slate-500">Mỗi thiết bị sẽ được cấp 1 mã rút gọn riêng</span>
            </div>

            <div className="flex items-center space-x-3 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="w-8 h-8 rounded-xl bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center disabled:opacity-40 transition cursor-pointer"
                aria-label="Giảm số lượng"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-sm font-extrabold font-mono w-6 text-center text-slate-900">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                disabled={quantity >= 5}
                className="w-8 h-8 rounded-xl bg-white text-slate-700 hover:bg-slate-200 flex items-center justify-center disabled:opacity-40 transition cursor-pointer"
                aria-label="Tăng số lượng"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Shipping Information & Order Checkout */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <ShoppingBag className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                2. Thông Tin Nhận Hàng & Thanh Toán
              </h2>
              <p className="text-xs text-slate-500">
                Giao hàng đến tận tay bạn và cấp mã thiết bị tự động
              </p>
            </div>
          </div>

          {formError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold leading-relaxed">
              {formError}
            </div>
          )}

          <form onSubmit={handleOpenPayment} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Họ và tên người nhận
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-sm bg-slate-50/50"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Số điện thoại nhận hàng (10 số)
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0912345678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-sm bg-slate-50/50 font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Địa chỉ giao nhận thiết bị
              </label>
              <textarea
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                rows={2}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-sm bg-slate-50/50 resize-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ghi chú cho đơn hàng (không bắt buộc)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Giao giờ hành chính, gọi trước khi giao..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 text-xs bg-slate-50/50"
              />
            </div>

            {/* Price Summary Breakdown */}
            <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Đơn giá thiết bị:</span>
                <span className="font-mono font-bold text-slate-900">
                  {unitPrice.toLocaleString('vi-VN')}đ x {quantity}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>Phí vận chuyển toàn quốc:</span>
                <span className="text-emerald-700 font-bold">Miễn phí (0đ)</span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>Quyền đo &amp; phân tích:</span>
                <span className="text-teal-800 font-bold">
                  Không giới hạn lượt quét trọn đời
                </span>
              </div>

              <div className="pt-2 border-t border-teal-200/70 flex items-center justify-between text-sm">
                <span className="font-extrabold text-slate-900">Tổng thanh toán:</span>
                <span className="text-xl font-black text-teal-800 font-mono">
                  {totalPrice.toLocaleString('vi-VN')}đ
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isProcessingPayment}
              className="disabled:opacity-60 w-full py-4 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-teal-600/25 hover:shadow-teal-600/40 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Smartphone className="w-5 h-5" aria-hidden="true" />
              <span>Tiến Hành Thanh Toán (MoMo / Stripe)</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>

      {/* 3. SIZE GUIDE TABLE & FUN A4 PAPER / NOTEBOOK MEASURING TIP */}
      <div id="size-guide-section" className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 border border-teal-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Ruler className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  Bảng Quy Đổi Cỡ Giày & Mẹo Đo Chân Bằng Giấy A4 / Cuốn Vở
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                  Mẹo vui tại nhà
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Không có thước đo? Chỉ cần 1 tờ giấy A4 hoặc cuốn vở học sinh là bạn biết ngay cỡ chân của mình!
              </p>
            </div>
          </div>
        </div>

        {/* Fun Measuring Guide Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-50/80 via-white to-teal-50/60 border border-amber-200/80 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-black text-amber-900 uppercase tracking-wider">
            <FileText className="w-4 h-4 text-amber-700" />
            <span>Mẹo đo chân siêu vui khi không có thước:</span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Một tờ <strong>giấy A4 có chiều dài đúng 29.7 cm</strong> và một <strong>cuốn vở học sinh dài khoảng 24.0 cm</strong>. Hãy đặt tờ giấy A4 hoặc cuốn vở xuống sàn phẳng sát mép tường, sau đó áp gót chân của bạn sát vào tường:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-900">1. Ngắn hơn cuốn vở</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">Size S</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Nếu bàn chân bạn đặt lên cuốn vở mà còn dư khoảng 1 - 2 đốt ngón tay (dài tầm 22.5 - 24.0cm), hoặc đặt lên tờ A4 mà phần giấy thừa ra khoảng 5 - 6cm → Cỡ chân của bạn là <strong>Size S (EU 36 - 38)</strong>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-white border-2 border-teal-500/80 shadow-2xs space-y-1.5 relative">
              <span className="absolute -top-2 right-3 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[9px] font-black uppercase">
                Phổ biến nhất
              </span>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-900">2. Dài hơn cuốn vở một chút</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-600 text-white">Size M</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Bàn chân bạn dài nhỉnh hơn cuốn vở một chút (khoảng 24.5 - 26.5cm), hoặc đặt lên tờ A4 thấy còn dư khoảng 2 - 3 ngón tay (tầm 3 - 4cm) → Hãy chọn ngay <strong>Size M (EU 39 - 42)</strong> nhé (đa số người Việt đi cỡ này)!
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-900">3. Gần như che hết tờ A4</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-white">Size L</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Bàn chân bạn dài vượt hẳn cuốn vở học sinh và khi áp lên tờ giấy A4 thì gần như che trọn tờ giấy (chỉ thừa dưới 1 - 2cm) → Bạn có bàn chân lớn thể thao, chọn <strong>Size L (EU 43 - 45)</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Detailed Reference Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-700 font-extrabold uppercase border-b border-slate-200 text-[11px]">
              <tr>
                <th className="py-3 px-4">Cỡ Cảm Biến SoleSense</th>
                <th className="py-3 px-4">Cỡ Giày Chuẩn EU</th>
                <th className="py-3 px-4">Chiều Dài Bàn Chân</th>
                <th className="py-3 px-4">Mẹo Nhận Biết Tờ A4 / Vở</th>
                <th className="py-3 px-4">Đối Tượng Phù Hợp</th>
                <th className="py-3 px-4 text-center">Chọn Kích Cỡ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              <tr className={selectedSize === 'S' ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'}>
                <td className="py-3.5 px-4 font-extrabold text-slate-900 font-mono">
                  Size S
                </td>
                <td className="py-3.5 px-4 font-bold text-teal-800 font-mono">
                  EU 36 – 38
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                  22.5 – 24.0 cm
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Ngắn hơn hoặc bằng cuốn vở học sinh (~24cm)
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Nữ giới, thiếu niên, người chân thon gọn
                </td>
                <td className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSize('S');
                      window.scrollTo({ top: 320, behavior: 'smooth' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selectedSize === 'S'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 hover:border-teal-500 text-slate-700'
                    }`}
                  >
                    {selectedSize === 'S' ? '✓ Đang chọn' : 'Chọn Size S'}
                  </button>
                </td>
              </tr>

              <tr className={selectedSize === 'M' ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'}>
                <td className="py-3.5 px-4 font-extrabold text-slate-900 font-mono">
                  Size M <span className="text-[10px] text-teal-700 font-bold block">(Khuyên dùng)</span>
                </td>
                <td className="py-3.5 px-4 font-bold text-teal-800 font-mono">
                  EU 39 – 42
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                  24.5 – 26.5 cm
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Dài hơn cuốn vở một chút, cách mép trên tờ A4 khoảng 3 - 4cm
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Đa số nam giới Việt Nam, nữ chân vừa & lớn
                </td>
                <td className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSize('M');
                      window.scrollTo({ top: 320, behavior: 'smooth' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selectedSize === 'M'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 hover:border-teal-500 text-slate-700'
                    }`}
                  >
                    {selectedSize === 'M' ? '✓ Đang chọn' : 'Chọn Size M'}
                  </button>
                </td>
              </tr>

              <tr className={selectedSize === 'L' ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'}>
                <td className="py-3.5 px-4 font-extrabold text-slate-900 font-mono">
                  Size L
                </td>
                <td className="py-3.5 px-4 font-bold text-teal-800 font-mono">
                  EU 43 – 45
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                  27.0 – 28.5 cm
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Gần che trọn chiều dài tờ A4 (chỉ thừa khoảng 1cm)
                </td>
                <td className="py-3.5 px-4 text-slate-600">
                  Nam chân to, người chơi bóng rổ / thể thao
                </td>
                <td className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSize('L');
                      window.scrollTo({ top: 320, behavior: 'smooth' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selectedSize === 'L'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 hover:border-teal-500 text-slate-700'
                    }`}
                  >
                    {selectedSize === 'L' ? '✓ Đang chọn' : 'Chọn Size L'}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* MICROSERVICE PAYMENT MODAL (MOMO QR & STRIPE) */}
      {isPaymentOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-slate-900 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-teal-50 via-white to-emerald-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Cổng Thanh Toán Đơn Hàng #{orderCode}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Microservice Payment Gateway • MoMo & Stripe
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPaymentOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Gateway Selector Tabs */}
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setSelectedGateway('MOMO')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center space-x-2 cursor-pointer ${
                    selectedGateway === 'MOMO'
                      ? 'bg-white text-[#A50064] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-[#A50064] text-white flex items-center justify-center font-bold text-[10px]">
                    M
                  </div>
                  <span>Ví Điện Tử MoMo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedGateway('STRIPE')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center space-x-2 cursor-pointer ${
                    selectedGateway === 'STRIPE'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  <span>Thẻ Stripe Quốc Tế</span>
                </button>
              </div>

              {paymentError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {paymentError}
                </div>
              )}

              {/* GATEWAY 1: MOMO QR CODE */}
              {selectedGateway === 'MOMO' && (
                <div className="space-y-4 text-center">
                  <div className="p-4 bg-gradient-to-b from-[#A50064]/5 to-transparent rounded-2xl border border-[#A50064]/20 inline-block shadow-inner relative">
                    {/* MoMo QR Image generated for payment-service */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                        `https://test-payment.momo.vn/v2/gateway/pay?orderId=${orderCode}&amount=${totalPrice}&partnerCode=MOMOLRJZ20181206`
                      )}`}
                      alt="Mã QR thanh toán ví điện tử MoMo"
                      className="w-52 h-52 mx-auto rounded-xl object-contain bg-white p-2 border border-[#A50064]/30"
                    />
                    <div className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#A50064] text-white text-[11px] font-extrabold shadow-xs">
                      <span>Quét bằng ứng dụng MoMo</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-left bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                    <div className="flex justify-between py-1 border-b border-slate-200/80">
                      <span className="text-slate-500 font-medium">Số tiền thanh toán:</span>
                      <span className="font-mono font-black text-[#A50064] text-base">
                        {totalPrice.toLocaleString('vi-VN')}đ
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200/80">
                      <span className="text-slate-500 font-medium">Mã đơn hàng:</span>
                      <span className="font-mono font-bold text-slate-900">{orderCode}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200/80">
                      <span className="text-slate-500 font-medium">Phương thức:</span>
                      <span className="font-semibold text-slate-800">Ví điện tử MoMo</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500 font-medium">Hình thức:</span>
                      <span className="text-emerald-700 font-bold">Quét mã QR thanh toán tự động</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isProcessingPayment}
                    onClick={handleConfirmPayment}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#A50064] to-[#C40076] hover:from-[#8C0054] hover:to-[#A50064] text-white font-extrabold text-sm shadow-md shadow-[#A50064]/20 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isProcessingPayment ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Đang kiểm tra kết quả thanh toán...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Xác Nhận Đã Quét Mã & Thanh Toán MoMo</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* GATEWAY 2: STRIPE CREDIT CARD */}
              {selectedGateway === 'STRIPE' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Bạn sẽ được chuyển sang trang thanh toán bảo mật của Stripe để nhập thẻ. SoleSense không nhận và
                    không lưu số thẻ. Thanh toán xong, bạn tự động quay lại đây và thiết bị được cấp vào tài khoản.
                  </p>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Tổng tiền thanh toán:</span>
                    <span className="font-mono font-black text-indigo-700 text-base">
                      {totalPrice.toLocaleString('vi-VN')}đ
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isProcessingPayment}
                    onClick={() => goToStripe(orderCode)}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-extrabold text-sm shadow-md shadow-indigo-600/20 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isProcessingPayment ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Đang chuyển sang Stripe...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Thanh Toán {totalPrice.toLocaleString('vi-VN')}đ Qua Stripe</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS MODAL WITH BINDED NEW HARDWARE DEVICE */}
      {isSuccessModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-slate-900 p-6 sm:p-8 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-md shadow-emerald-500/20">
              <PackageCheck className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Đặt Hàng & Thanh Toán Thành Công!
              </h3>
              <p className="text-xs text-slate-600">
                Bộ thiết bị cảm biến đang được chuẩn bị để giao đến địa chỉ của bạn: <strong>{deliveryAddress}</strong>
              </p>
            </div>

            {/* Generated Device Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 text-left space-y-2">
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
                MÃ THIẾT BỊ MỚI ĐÃ ĐƯỢC CẤP VÀO TÀI KHOẢN:
              </span>
              {purchasedDevices.map((device) => (
                <div key={device.sensorCode} className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xl font-black text-slate-900 block">
                      Thiết bị #{device.shortCode || getSensorShortCode(device.sensorCode)}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      {device.sensorCode} • Cỡ EU {device.shoeSizeEu}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-200/80 text-emerald-900 text-xs font-black">
                    Kích Hoạt
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-teal-200/70 flex items-center justify-between text-xs text-teal-900 font-bold">
                <span>Quyền đo &amp; lưu lịch sử:</span>
                <span className="font-mono text-emerald-700">Không giới hạn (Trọn đời)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/my-scan')}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Activity className="w-4 h-4 text-emerald-400" />
                <span>Vào Quét Ngay</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/my-profile')}
                className="w-full py-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Footprints className="w-4 h-4" />
                <span>Xem Hồ Sơ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
