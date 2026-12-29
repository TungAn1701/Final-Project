import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import { paymentApi } from '../../api/paymentApi';
import {
  verificationStore,
  getSensorShortCode,
} from '../../api/verificationStore';
import { ORDERED_SENSORS_1311 } from '../../constants/sensorLayout1311';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import { ThermalFootMap } from '../../components/Biomechanical/ThermalFootMap';
import { InsolePromoCard } from '../../components/CustomerPortal/InsolePromoCard';
import { FootSelfCheckCard } from '../../components/CustomerPortal/FootSelfCheckCard';
import {
  Cpu,
  CheckCircle2,
  Activity,
  Footprints,
  Eye,
  History,
  ArrowRight,
  Sliders,
  KeyRound,
  Scale,
  X,
  AlertCircle,
  Infinity as InfinityIcon,
} from 'lucide-react';

const INLINE_SENSOR_POINTS = ORDERED_SENSORS_1311.map((s) => ({
  id: s.id,
  label: s.shortLabel,
}));

const getKpaColor = (kPa) => {
  if (kPa >= 120) return { fill: '#F43F5E', stroke: '#E11D48' };
  if (kPa >= 45) return { fill: '#F59E0B', stroke: '#D97706' };
  if (kPa >= 15) return { fill: '#10B981', stroke: '#059669' };
  return { fill: '#0EA5E9', stroke: '#0284C7' };
};

export const MyProfile = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const customerId = user?.customerId || 'CUST-8801';

  const [customerData, setCustomerData] = useState(() =>
    verificationStore.getBiometricProfileOverride(customerId)
  );
  const [mySensors, setMySensors] = useState(() =>
    verificationStore.getSensorsByCustomerId(customerId)
  );
  const [myTickets, setMyTickets] = useState(() =>
    verificationStore.getTicketsByCustomer(customerId)
  );
  const [activeResultTicket, setActiveResultTicket] = useState(() => {
    const tickets = verificationStore.getTicketsByCustomer(customerId);
    return tickets.find((t) => t.status === 'CONSUMED' && t.resultSummary) || null;
  });
  const [statusBanner, setStatusBanner] = useState(null);

  // Biometric Profile Edit Modal
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editWeightKg, setEditWeightKg] = useState('70');
  const [editHeightCm, setEditHeightCm] = useState('170');
  const [editShoeSizeEu, setEditShoeSizeEu] = useState('41');
  const [editMedicalNotes, setEditMedicalNotes] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFormError, setProfileFormError] = useState('');

  // Manual Serial Activation Modal
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [serialInput, setSerialInput] = useState('');
  const [serialSize, setSerialSize] = useState('M');
  const [serialLabel, setSerialLabel] = useState('');
  const [isActivating, setIsActivating] = useState(false);
  const [activateError, setActivateError] = useState('');

  // Heatmap Modal
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const refreshLocalData = useCallback(() => {
    const sensors = verificationStore.getSensorsByCustomerId(customerId);
    const tickets = verificationStore.getTicketsByCustomer(customerId);
    setMySensors(sensors);
    setMyTickets(tickets);
    const latestConsumed = tickets.find((t) => t.status === 'CONSUMED' && t.resultSummary);
    if (latestConsumed) {
      setActiveResultTicket((prev) => prev || latestConsumed);
    }
  }, [customerId]);

  useEffect(() => {
    let mounted = true;

    customerApi
      .getCustomerById(customerId)
      .then((data) => {
        if (mounted && data) {
          const override = verificationStore.getBiometricProfileOverride(customerId);
          setCustomerData(override ? { ...data, ...override } : data);
        }
      })
      .catch(() => {
        // Offline fallback uses local override
      });

    paymentApi
      .getWalletSummary(customerId)
      .then((summary) => {
        if (mounted && summary?.devices?.length > 0) {
          const synced = verificationStore.syncDevicesFromBackend(
            customerId,
            summary.devices,
            user?.displayName || user?.username || 'Khách hàng'
          );
          setMySensors(synced);
        }
      })
      .catch(() => {
        // Offline fallback
      });

    // Online-first: load real PostgreSQL sessions (including ESP32 BLE & WebSocket ML-analyzed sessions)
    sessionApi
      .getCustomerSessions(customerId)
      .then(async (dbSessions) => {
        if (!mounted || !Array.isArray(dbSessions) || dbSessions.length === 0) return;
        const mapped = await Promise.all(
          dbSessions.slice(0, 12).map(async (sess) => {
            let steps = [];
            try {
              steps = await sessionApi.getFootsteps(sess.id);
            } catch {
              steps = [];
            }
            return verificationStore.mapBackendSessionToTicket(
              sess,
              steps,
              user?.displayName || user?.username || 'Khách hàng'
            );
          })
        );
        const validDb = mapped.filter(Boolean);
        if (mounted && validDb.length > 0) {
          const localTickets = verificationStore.getTicketsByCustomer(customerId);
          const dbIds = new Set(validDb.map((t) => t.sessionId));
          const merged = [
            ...validDb,
            ...localTickets.filter((t) => !t.sessionId || !dbIds.has(t.sessionId)),
          ];
          setMyTickets(merged);
          setActiveResultTicket(validDb[0]);
        }
      })
      .catch(() => {
        // Offline fallback keeps verificationStore tickets
      });

    return () => {
      mounted = false;
    };
  }, [customerId, user?.displayName, user?.username]);

  const primarySensor = mySensors[0] || null;

  const profile = {
    id: customerData?.id || customerId,
    fullName:
      customerData?.fullName ||
      user?.displayName?.replace('Khách hàng: ', '')?.replace('Bệnh nhân: ', '') ||
      user?.username ||
      'Khách hàng mới',
    shoeSizeEu: Number(customerData?.shoeSizeEu || primarySensor?.shoeSizeEu || 42.0),
    weightKg: Number(customerData?.weightKg || 70.0),
    heightCm: Number(customerData?.heightCm || 170.0),
    medicalNotes: customerData?.medicalNotes || '',
  };

  const consumedScans = myTickets.filter((t) => t.status === 'CONSUMED');

  const openEditProfileModal = () => {
    setEditWeightKg(String(profile.weightKg));
    setEditHeightCm(String(profile.heightCm));
    setEditShoeSizeEu(String(profile.shoeSizeEu));
    setEditMedicalNotes(profile.medicalNotes || '');
    setProfileFormError('');
    setIsEditProfileOpen(true);
  };

  const handleSaveBiometricProfile = async (e) => {
    e.preventDefault();
    setProfileFormError('');

    const w = parseFloat(editWeightKg);
    const h = parseFloat(editHeightCm);
    const shoe = parseFloat(editShoeSizeEu);

    if (Number.isNaN(w) || w < 20 || w > 220) {
      setProfileFormError('Cân nặng phải nằm trong khoảng 20 – 220 kg.');
      return;
    }
    if (Number.isNaN(h) || h < 90 || h > 230) {
      setProfileFormError('Chiều cao phải nằm trong khoảng 90 – 230 cm.');
      return;
    }
    if (Number.isNaN(shoe) || shoe < 28 || shoe > 50) {
      setProfileFormError('Cỡ giày EU phải nằm trong khoảng 28 – 50.');
      return;
    }

    setIsSavingProfile(true);
    const patch = {
      weightKg: w,
      heightCm: h,
      shoeSizeEu: shoe,
      medicalNotes: editMedicalNotes.trim(),
    };

    try {
      const updated = await customerApi.updateCustomer(customerId, {
        ...(customerData || {}),
        fullName: profile.fullName,
        ...patch,
      });
      setCustomerData(updated || { ...(customerData || {}), ...patch });
    } catch {
      setCustomerData((prev) => ({ ...(prev || {}), ...patch }));
    }

    verificationStore.saveBiometricProfileOverride(customerId, patch);
    setIsSavingProfile(false);
    setIsEditProfileOpen(false);
    setStatusBanner({
      type: 'success',
      message: `Đã cập nhật hồ sơ cơ sinh học: Cỡ giày EU ${shoe} • ${h} cm • ${w} kg.`,
    });
  };

  const handleActivateSerial = async (e) => {
    e.preventDefault();
    setActivateError('');
    if (!serialInput.trim()) {
      setActivateError('Vui lòng nhập mã Serial in trên hộp thiết bị (vd: 8809 hoặc SN-INS-2026-8809).');
      return;
    }

    setIsActivating(true);
    let backendDevice = null;
    try {
      const res = await paymentApi.activateDeviceBySerial(customerId, {
        sensorCode: serialInput.trim(),
        deviceSize: serialSize,
        deviceLabel: serialLabel.trim(),
      });
      backendDevice = res?.device || null;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 409 || status === 403) {
        setActivateError(err?.response?.data?.message || 'Không thể kích hoạt mã thiết bị này.');
        setIsActivating(false);
        return;
      }
      // Offline preview fallback when payment-service is unreachable
    }

    const localRes = verificationStore.activateDeviceBySerial({
      customerId,
      customerName: profile.fullName,
      rawSerial: backendDevice?.sensorCode || serialInput.trim(),
      deviceSize: backendDevice?.deviceSize || serialSize,
      deviceLabel: backendDevice?.deviceLabel || serialLabel.trim(),
    });

    setIsActivating(false);
    if (!localRes.ok) {
      setActivateError(localRes.message);
      return;
    }

    refreshLocalData();
    setSerialInput('');
    setSerialLabel('');
    setIsActivateModalOpen(false);
    setStatusBanner({
      type: 'success',
      message: `${localRes.message} Bạn có thể vào Trạm Quét để hiệu chuẩn và đo không giới hạn ngay.`,
    });
  };

  const handleOpenHeatmapForScan = (ticket, scanNumberLabel = '') => {
    const summary = ticket?.resultSummary;
    const rightP = summary?.rightPressures || summary?.pressures;
    const leftP = summary?.leftPressures;
    const devShort = getSensorShortCode(ticket?.sensorCode || primarySensor?.sensorCode);
    setActiveHeatmapSession({
      id: `${scanNumberLabel || 'Kết quả đo 1-3-1-1'} • Thiết bị #${devShort}`,
      symmetryPct: summary?.symmetryPct ?? null,
      archClass: summary?.archClass ?? null,
      archIndexPredicted: summary?.archIndexPredicted ?? summary?.archIndex ?? null,
      probHighArch: summary?.probHighArch ?? null,
      probNormalArch: summary?.probNormalArch ?? null,
      probFlatFoot: summary?.probFlatFoot ?? null,
      flatFootScreening: summary?.flatFootScreening ?? null,
      cadInsoleSpec: summary?.cadInsoleSpec ?? null,
    });
    const steps = [];
    const scannedSide = summary?.scanMode === 'left' ? 'left' : 'right';
    if (scannedSide === 'left' && leftP) {
      steps.push({
        durationMs: 635,
        footSide: 'left',
        peakPressureP0: leftP.p0,
        peakPressureP1: leftP.p1,
        peakPressureP2: leftP.p2,
        peakPressureP3: leftP.p3,
        peakPressureP4: leftP.p4,
        peakPressureP5: leftP.p5,
      });
    } else if (rightP) {
      steps.push({
        durationMs: 640,
        footSide: 'right',
        peakPressureP0: rightP.p0,
        peakPressureP1: rightP.p1,
        peakPressureP2: rightP.p2,
        peakPressureP3: rightP.p3,
        peakPressureP4: rightP.p4,
        peakPressureP5: rightP.p5,
        archClass: summary?.archClass ?? null,
        archIndexPredicted: summary?.archIndexPredicted ?? summary?.archIndex ?? null,
        probHighArch: summary?.probHighArch ?? null,
        probNormalArch: summary?.probNormalArch ?? null,
        probFlatFoot: summary?.probFlatFoot ?? null,
        flatFootScreening: summary?.flatFootScreening ?? null,
        cadInsoleSpec: summary?.cadInsoleSpec ?? null,
      });
    }
    setActiveFootsteps(steps);
    setIsHeatmapOpen(true);
  };

  const currentResult = activeResultTicket?.resultSummary || {
    sensorLayout: '1-3-1-1-TRIANGLE-RIGHT-41-43',
    scanMode: 'right',
    archClass: 2,
    archIndex: 0.304,
    archIndexPredicted: 0.304,
    leftArchIndex: null,
    rightArchIndex: 0.304,
    symmetryPct: null,
    archType: 'Bàn chân bẹt (Pes Planus)',
    archSupportMm: 18.3,
    tpuHardness: 'Shore 69.6A (Vòm)',
    heelCup: 'Chén gót 13.2 mm',
    cadInsoleSpec: {
      archHeightMm: 18.3,
      heelWedgeDeg: 5.46,
      heelCupDepthMm: 13.24,
      metaDomeMm: 0.07,
      shoreArchA: 69.6,
      shoreHeelA: 49.7,
      shoreForeA: 41.9,
    },
    peakKpa: 168.5,
    steps: 3,
    pressures: { p0: 168.5, p1: 94.2, p2: 21.4, p3: 22.8, p4: 20.6, p5: 53.4 },
    leftPressures: { p0: 162.0, p1: 91.0, p2: 19.5, p3: 20.1, p4: 18.8, p5: 49.0 },
    rightPressures: { p0: 168.5, p1: 94.2, p2: 21.4, p3: 22.8, p4: 20.6, p5: 53.4 },
  };

  const activeFootSide = currentResult.scanMode === 'left' ? 'left' : 'right';
  const activePressures =
    activeFootSide === 'left'
      ? currentResult.leftPressures || currentResult.pressures
      : currentResult.rightPressures || currentResult.pressures;

  return (
    <div className="space-y-6">
      {/* BENTO ROW 1: BIOMETRIC PROFILE SUMMARY & UNLIMITED SCAN STATUS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Cols: Customer Personal Summary & Biometric Edit */}
        <div className="lg:col-span-7 glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-white via-teal-50/40 to-sky-50/40">
          <div className="space-y-2">
            <div className="flex items-center flex-wrap gap-2">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 bg-teal-100/80 text-teal-800 rounded-full text-xs font-bold">
                <Footprints className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Hồ Sơ Cơ Sinh Học &amp; Thiết Bị</span>
              </span>
              <button
                type="button"
                onClick={openEditProfileModal}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white hover:bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold transition cursor-pointer"
              >
                <Sliders className="w-3 h-3" aria-hidden="true" />
                <span>Cập nhật chỉ số</span>
              </button>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Xin chào, {profile.fullName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Cỡ giày:{' '}
              <strong className="text-teal-700 font-bold font-mono">EU {profile.shoeSizeEu}</strong> • Chiều cao / Cân nặng:{' '}
              <strong className="text-slate-800 font-mono">
                {profile.heightCm} cm / {profile.weightKg} kg
              </strong>
            </p>
            {profile.medicalNotes && (
              <p className="text-xs text-slate-500 italic">Ghi chú: {profile.medicalNotes}</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/my-scan')}
            className="inline-flex items-center justify-center space-x-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-teal-600/20 transition cursor-pointer shrink-0 min-h-[48px]"
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Quét Thông Số Mới</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Right 5 Cols: Unlimited Scan Status & Device Activation */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-6 flex flex-col justify-between bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/60 border-emerald-200">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 block">
                Chế Độ Đo &amp; Thiết Bị
              </span>
              <span className="text-xs text-slate-500">
                Mua thiết bị 1 lần • Quét thoải mái trọn đời
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivateError('');
                setIsActivateModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs shadow-2xs transition cursor-pointer shrink-0 min-h-[38px]"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Nhập mã Serial</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="p-3.5 rounded-2xl bg-white border border-emerald-200 shadow-2xs">
              <span className="text-xs text-slate-500 block">Quyền quét</span>
              <span className="text-lg sm:text-xl font-extrabold text-emerald-700 flex items-center space-x-1.5 mt-0.5">
                <InfinityIcon className="w-5 h-5" aria-hidden="true" />
                <span>Không giới hạn</span>
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <span className="text-xs text-slate-500 block">Đã thực hiện</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-sky-700 font-mono tabular-nums">
                {consumedScans.length}{' '}
                <span className="text-xs font-sans font-semibold text-slate-600">phiên</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span className="font-medium">{statusBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-700 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BENTO ROW 2: EXTRACTED PARAMETERS & OWNED DEVICES (LEFT 7 COLS) + DUAL-FOOT MAP (RIGHT 5 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 glass-card rounded-3xl p-6 flex flex-col justify-between space-y-5">
          {consumedScans.length > 0 ? (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center space-x-2.5">
                  <Footprints className="w-5 h-5 text-teal-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Thông Số Bàn Chân &amp; Đề Xuất Lót Giày Của Bạn
                    </h3>
                    <p className="text-xs text-slate-500">
                      {primarySensor
                        ? `Phân tích từ Thiết bị #${getSensorShortCode(
                            activeResultTicket?.sensorCode || primarySensor?.sensorCode
                          )}`
                        : 'Tài khoản chưa liên kết thiết bị cảm biến'}
                    </p>
                  </div>
                </div>
                {currentResult.symmetryPct != null && (
                  <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-extrabold font-mono">
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Đối xứng {currentResult.symmetryPct}%</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mt-4">
                <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 bento-animate">
                  <span className="text-xs text-teal-800 font-bold block mb-1">
                    Chỉ Số Vòm Chân (Arch Index)
                  </span>
                  <div className="flex items-baseline space-x-2">
                    <span className="text-2xl font-extrabold text-teal-950 font-mono tabular-nums">
                      {currentResult.archIndex}
                    </span>
                    {currentResult.leftArchIndex != null && currentResult.rightArchIndex != null && (
                      <span className="text-[11px] font-mono text-teal-700 font-semibold">
                        (Trái {currentResult.leftArchIndex} • Phải {currentResult.rightArchIndex})
                      </span>
                    )}
                  </div>
                  <span className="block text-xs font-bold text-teal-700 mt-1">
                    {currentResult.archType}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 bento-animate">
                  <span className="text-xs text-sky-900 font-bold block mb-1">
                    Độ Cao Đệm Nâng Vòm Đề Xuất
                  </span>
                  <span className="text-2xl font-extrabold text-sky-800 font-mono tabular-nums">
                    {currentResult.archSupportMm} mm
                  </span>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Hỗ trợ nâng vòm trong &amp; giữ thẳng trục cổ chân
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 bento-animate">
                  <span className="text-xs text-slate-700 font-bold block mb-1">
                    Độ Cứng Đệm Lót Giày
                  </span>
                  <span className="text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {currentResult.tpuHardness}
                  </span>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Hiệu chỉnh theo cân nặng {profile.weightKg} kg &amp; cỡ EU {profile.shoeSizeEu}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 bento-animate">
                  <span className="text-xs text-slate-700 font-bold block mb-1">
                    Đệm Giảm Chấn Gót Chân
                  </span>
                  <span className="text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {currentResult.heelCup}
                  </span>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Áp lực đỉnh ghi nhận: {currentResult.peakKpa} kPa
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <FootSelfCheckCard
              embedded
              hasDevice={Boolean(primarySensor)}
              onAction={() => navigate(primarySensor ? '/my-scan' : '/buy-device')}
              actionLabel={primarySensor ? 'Quét Kiểm Tra Ngay' : 'Xem Bộ Lót Cảm Biến'}
            />
          )}

          {/* Owned Devices Summary Strip */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <Cpu className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  Thiết bị cảm biến trong tài khoản ({mySensors.length} thiết bị)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {mySensors.length > 0
                    ? mySensors
                        .map(
                          (s) =>
                            `Thiết bị #${s.shortCode || getSensorShortCode(s.sensorCode)} (EU ${s.shoeSizeEu})`
                        )
                        .join(' • ')
                    : 'Chưa có thiết bị nào. Bạn có thể đặt mua mới hoặc nhập Mã Serial trên hộp để kích hoạt.'}
                </div>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActivateError('');
                  setIsActivateModalOpen(true);
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer"
              >
                + Kích hoạt Serial
              </button>
              {mySensors.length > 0 ? (
                <button
                  type="button"
                  onClick={() => navigate('/my-scan')}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  Vào Trạm Quét →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/buy-device')}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  Đặt Mua Thiết Bị →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: 2D Single-Foot Plantar Pressure Map (1-3-1-1) or Promo Card */}
        {primarySensor ? (
          <div className="lg:col-span-5 glass-card rounded-3xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Bản Đồ Áp Lực {activeFootSide === 'left' ? 'Chân Trái' : 'Chân Phải'} (1-3-1-1)
                </h3>
                <p className="text-xs text-slate-500">
                  Phân bố 6 vùng cảm biến sơ đồ 1-3-1-1 Tam giác
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleOpenHeatmapForScan(
                    activeResultTicket || consumedScans[0],
                    'Chi tiết bàn chân'
                  )
                }
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Phóng to</span>
              </button>
            </div>

            <div className="my-4 space-y-3">
              <div className="flex flex-col items-center">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                  {activeFootSide === 'left' ? 'Chân Trái' : 'Chân Phải'} • AI {currentResult.archIndex}
                </span>
                <div className="w-44 h-68 p-2.5 rounded-2xl bg-gradient-to-b from-teal-50/50 to-slate-50 border border-teal-100 flex items-center justify-center">
                  <ThermalFootMap
                    pressures={activePressures}
                    footSide={activeFootSide}
                    className="w-full h-full"
                    ariaLabel={`Bản đồ nhiệt 6 cảm biến áp lực ${activeFootSide === 'left' ? 'bàn chân trái' : 'bàn chân phải'}`}
                  />
                </div>
              </div>

              {/* Compact 6-channel peak pressure grid */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {INLINE_SENSOR_POINTS.map((pt) => {
                  const val = activePressures?.[pt.id] || 0;
                  const clr = getKpaColor(val);
                  return (
                    <div
                      key={pt.id}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-1.5 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: clr.fill }}
                        />
                        <span className="text-slate-600 font-medium truncate">{pt.label}</span>
                      </div>
                      <span className="font-mono font-bold text-slate-900 shrink-0 ml-1 tabular-nums">
                        {val} kPa
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Đo trên:{' '}
                <strong className="text-teal-700 font-mono">
                  Thiết bị #{getSensorShortCode(activeResultTicket?.sensorCode || primarySensor?.sensorCode)}
                </strong>
              </span>
              <span>{currentResult.steps} bước chân</span>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-5 flex">
            <InsolePromoCard onBuyDevice={() => navigate('/buy-device')} />
          </div>
        )}
      </div>

      {/* BENTO ROW 3: CUSTOMER SCAN HISTORY */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <History className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Lịch Sử Các Phiên Quét Của Bạn ({consumedScans.length} Phiên)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Lưu trữ &amp; xem lại hoàn toàn miễn phí
          </span>
        </div>

        <div className="divide-y divide-slate-200/70 text-xs">
          {consumedScans.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              Chưa có phiên đo nào được ghi nhận. Hãy vào <strong>Quét cảm biến</strong> để thực hiện lần đo đầu tiên!
            </div>
          ) : (
            consumedScans.map((t, index) => {
              const isSelected = activeResultTicket?.id === t.id;
              const scanNumber = consumedScans.length - index;
              const devShort = getSensorShortCode(t.sensorCode);

              return (
                <div
                  key={t.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                    isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="font-extrabold text-slate-900 text-sm">
                        Phiên đo #{scanNumber}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-mono text-[11px] font-bold">
                        Thiết bị #{devShort}
                      </span>
                      {t.resultSummary?.symmetryPct != null && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[11px] font-bold">
                          Đối xứng {t.resultSummary.symmetryPct}%
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {t.consumedAt ? new Date(t.consumedAt).toLocaleString('vi-VN') : ''}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-800">
                      {t.resultSummary?.archType} • Nâng vòm:{' '}
                      <span className="text-teal-700 font-mono font-bold">
                        {t.resultSummary?.archSupportMm}mm
                      </span>{' '}
                      • <span className="font-mono text-sky-800">{t.resultSummary?.tpuHardness}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveResultTicket(t)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition cursor-pointer min-h-[38px]"
                    >
                      Xem thông số
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenHeatmapForScan(t, `Phiên đo #${scanNumber}`)}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer min-h-[38px]"
                    >
                      Bản đồ 2D
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* BIOMETRIC PROFILE EDIT MODAL */}
      {isEditProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-biometric-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingProfile) setIsEditProfileOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-md w-full overflow-hidden text-slate-900">
            <div className="px-6 py-4 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <Sliders className="w-5 h-5 text-teal-700" />
                <h3 id="edit-biometric-title" className="text-base font-extrabold text-slate-900">
                  Cập Nhật Hồ Sơ Cơ Sinh Học
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white text-slate-500 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBiometricProfile} className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Cân nặng, chiều cao và cỡ giày giúp hệ thống chuẩn hóa áp lực FSR và tính độ cứng đệm lót giày chính xác cho cơ thể bạn.
              </p>

              {profileFormError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{profileFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cân nặng (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="20"
                    max="220"
                    value={editWeightKg}
                    onChange={(e) => setEditWeightKg(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Chiều cao (cm)</label>
                  <input
                    type="number"
                    step="1"
                    min="90"
                    max="230"
                    value={editHeightCm}
                    onChange={(e) => setEditHeightCm(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-600"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cỡ giày (EU)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="28"
                    max="50"
                    value={editShoeSizeEu}
                    onChange={(e) => setEditShoeSizeEu(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:border-teal-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Ghi chú triệu chứng / vùng đau (không bắt buộc)
                </label>
                <textarea
                  rows={2}
                  value={editMedicalNotes}
                  onChange={(e) => setEditMedicalNotes(e.target.value)}
                  placeholder="Ví dụ: Đau gót chân phải khi chạy bộ, mỏi vòm khi đứng lâu..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-teal-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isSavingProfile ? 'Đang lưu...' : 'Lưu Hồ Sơ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL SERIAL ACTIVATION MODAL */}
      {isActivateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activate-serial-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isActivating) setIsActivateModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-teal-100 max-w-md w-full overflow-hidden text-slate-900">
            <div className="px-6 py-4 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <KeyRound className="w-5 h-5 text-emerald-700" />
                <h3 id="activate-serial-title" className="text-base font-extrabold text-slate-900">
                  Kích Hoạt Thiết Bị Bằng Mã Serial
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsActivateModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white text-slate-500 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleActivateSerial} className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Đã nhận hộp thiết bị cảm biến SoleSense? Nhập mã Serial in trên thân cảm biến hoặc tem hộp (ví dụ: <code className="font-mono font-bold text-teal-800">8809</code> hoặc <code className="font-mono font-bold text-teal-800">SN-INS-2026-8809</code>) để liên kết ngay vào tài khoản.
              </p>

              {activateError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{activateError}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Mã Serial thiết bị</label>
                <input
                  type="text"
                  value={serialInput}
                  onChange={(e) => setSerialInput(e.target.value)}
                  placeholder="SN-INS-2026-8809 hoặc 8809"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cỡ màng cảm biến</label>
                  <select
                    value={serialSize}
                    onChange={(e) => setSerialSize(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:border-emerald-600 bg-white"
                  >
                    <option value="S">Size S (EU 36–38)</option>
                    <option value="M">Size M (EU 39–42)</option>
                    <option value="L">Size L (EU 43–45)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tên gợi nhớ</label>
                  <input
                    type="text"
                    value={serialLabel}
                    onChange={(e) => setSerialLabel(e.target.value)}
                    placeholder="Vd: Giày chạy bộ"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsActivateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isActivating}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isActivating ? 'Đang kích hoạt...' : 'Kích Hoạt Thiết Bị'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive 2D Foot Pressure Heatmap Modal */}
      <FootPressureHeatmap
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        session={activeHeatmapSession}
        footsteps={activeFootsteps}
      />
    </div>
  );
};
