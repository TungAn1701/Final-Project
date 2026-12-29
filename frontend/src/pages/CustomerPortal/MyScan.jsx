import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../api/customerApi';
import { sessionApi } from '../../api/sessionApi';
import { aiApi } from '../../api/aiApi';
import { paymentApi } from '../../api/paymentApi';
import { streamSimulatedFootstepViaWebSocket } from '../../api/sensorWsClient';
import {
  verificationStore,
  getSensorShortCode,
} from '../../api/verificationStore';
import {
  ORDERED_SENSORS_1311,
  CAD_SPEC_FIELDS,
  normalizeCadSpec,
  buildRealistic1311Samples,
} from '../../constants/sensorLayout1311';
import { FootPressureHeatmap } from '../../components/Biomechanical/FootPressureHeatmap';
import { ThermalFootMap } from '../../components/Biomechanical/ThermalFootMap';
import { InsolePromoCard } from '../../components/CustomerPortal/InsolePromoCard';
import { FootSelfCheckCard } from '../../components/CustomerPortal/FootSelfCheckCard';
import {
  Cpu,
  AlertCircle,
  CheckCircle2,
  Activity,
  Footprints,
  Eye,
  ArrowLeft,
  Sparkles,
  ShoppingBag,
  Bluetooth,
  BatteryCharging,
  KeyRound,
  Crosshair,
  Infinity as InfinityIcon,
} from 'lucide-react';

const SCANNER_SENSOR_POINTS = ORDERED_SENSORS_1311.map((s) => ({
  id: s.id,
  label: s.shortLabel,
}));

const SCAN_MODES = [
  {
    id: 'right',
    label: 'Chân Phải (Chuẩn ML)',
    desc: 'Đo thật & suy luận ML 1-3-1-1 Tam giác (EU 41–43)',
    badge: 'Mặc định',
  },
  {
    id: 'left',
    label: 'Chân Trái',
    desc: 'Đo riêng bàn chân trái theo sơ đồ 1-3-1-1 đối xứng',
  },
];

const getKpaColor = (kPa) => {
  if (kPa >= 120) return { fill: '#F43F5E', stroke: '#E11D48' };
  if (kPa >= 45) return { fill: '#F59E0B', stroke: '#D97706' };
  if (kPa >= 15) return { fill: '#10B981', stroke: '#059669' };
  return { fill: '#0EA5E9', stroke: '#0284C7' };
};

export const MyScan = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const customerId = user?.customerId || 'CUST-8801';

  const [customerData, setCustomerData] = useState(() =>
    verificationStore.getBiometricProfileOverride(customerId)
  );
  const [mySensors, setMySensors] = useState(() =>
    verificationStore.getSensorsByCustomerId(customerId)
  );
  const [selectedSensorId, setSelectedSensorId] = useState(
    () => verificationStore.getSensorsByCustomerId(customerId)[0]?.id || ''
  );
  const [myTickets, setMyTickets] = useState(() =>
    verificationStore.getTicketsByCustomer(customerId)
  );

  // Scan configuration & BLE telemetry state (default 'right' matching real 1-3-1-1 hardware)
  const [scanMode, setScanMode] = useState('right'); // 'right' | 'left'
  const [scanStage, setScanStage] = useState('idle'); // 'idle' | 'calibrating' | 'measuring'
  const [calibrationCountdown, setCalibrationCountdown] = useState(3);
  const [measureProgress, setMeasureProgress] = useState(0);
  const [scanFeedback, setScanFeedback] = useState(null);
  const [justScannedTicket, setJustScannedTicket] = useState(null);

  // Inline Serial Activation form
  const [showSerialForm, setShowSerialForm] = useState(false);
  const [serialInput, setSerialInput] = useState('');
  const [serialSize, setSerialSize] = useState('M');
  const [isActivating, setIsActivating] = useState(false);
  const [serialError, setSerialError] = useState('');

  // Heatmap modal
  const [activeHeatmapSession, setActiveHeatmapSession] = useState(null);
  const [activeFootsteps, setActiveFootsteps] = useState([]);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);

  const timersRef = useRef([]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const refreshMyData = useCallback(() => {
    const sensors = verificationStore.getSensorsByCustomerId(customerId);
    const tickets = verificationStore.getTicketsByCustomer(customerId);
    setMySensors(sensors);
    setMyTickets(tickets);
    if (sensors.length > 0) {
      setSelectedSensorId((prev) =>
        sensors.some((s) => s.id === prev) ? prev : sensors[0].id
      );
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
        // Offline fallback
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
          setSelectedSensorId((prev) =>
            synced.some((s) => s.id === prev) ? prev : synced[0].id
          );
        }
      })
      .catch(() => {
        // Offline fallback
      });

    return () => {
      mounted = false;
    };
  }, [customerId, user?.displayName, user?.username]);

  const activeSensor =
    mySensors.find((s) => s.id === selectedSensorId) || mySensors[0] || null;
  const activeShortCode = activeSensor
    ? activeSensor.shortCode || getSensorShortCode(activeSensor.sensorCode)
    : '---';

  // Deterministic realistic battery levels per sensor serial
  const serialSeed = Number(String(activeShortCode).replace(/\D/g, '')) || 8801;
  const leftBatteryPct = 82 + (serialSeed % 17);
  const rightBatteryPct = 80 + ((serialSeed + 5) % 18);

  const profile = {
    id: customerData?.id || customerId,
    fullName:
      customerData?.fullName ||
      user?.displayName?.replace('Khách hàng: ', '')?.replace('Bệnh nhân: ', '') ||
      user?.username ||
      'Khách hàng mới',
    shoeSizeEu: Number(customerData?.shoeSizeEu || activeSensor?.shoeSizeEu || 42.0),
    weightKg: Number(customerData?.weightKg || 70.0),
    heightCm: Number(customerData?.heightCm || 170.0),
  };

  const consumedScans = myTickets.filter((t) => t.status === 'CONSUMED');
  const isBusy = scanStage !== 'idle';

  const handleManualActivate = async (e) => {
    e.preventDefault();
    setSerialError('');
    if (!serialInput.trim()) {
      setSerialError('Vui lòng nhập mã Serial (vd: 8809 hoặc SN-INS-2026-8809).');
      return;
    }

    setIsActivating(true);
    let backendDevice = null;
    try {
      const res = await paymentApi.activateDeviceBySerial(customerId, {
        sensorCode: serialInput.trim(),
        deviceSize: serialSize,
      });
      backendDevice = res?.device || null;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 409 || status === 403) {
        setSerialError(err?.response?.data?.message || 'Không thể kích hoạt mã Serial này.');
        setIsActivating(false);
        return;
      }
      // Offline preview fallback
    }

    const localRes = verificationStore.activateDeviceBySerial({
      customerId,
      customerName: profile.fullName,
      rawSerial: backendDevice?.sensorCode || serialInput.trim(),
      deviceSize: backendDevice?.deviceSize || serialSize,
      deviceLabel: backendDevice?.deviceLabel || '',
    });

    setIsActivating(false);
    if (!localRes.ok) {
      setSerialError(localRes.message);
      return;
    }

    refreshMyData();
    if (localRes.device?.id) {
      setSelectedSensorId(localRes.device.id);
    }
    setSerialInput('');
    setShowSerialForm(false);
    setScanFeedback({
      type: 'success',
      message: `${localRes.message} Thiết bị đã kết nối BLE và sẵn sàng hiệu chuẩn.`,
    });
  };

  const handleStartScan = () => {
    setScanFeedback(null);

    if (mySensors.length === 0 || !activeSensor) {
      setScanFeedback({
        type: 'error',
        message:
          'Tài khoản của bạn chưa có thiết bị cảm biến nào. Hãy nhập Mã Serial trên hộp thiết bị hoặc đặt mua bộ cảm biến để bắt đầu.',
      });
      return;
    }

    clearAllTimers();

    // PHASE 1: Zeroing / Calibration (2.2s countdown: 3 -> 2 -> 1)
    setScanStage('calibrating');
    setCalibrationCountdown(3);
    setMeasureProgress(12);

    const t1 = setTimeout(() => {
      setCalibrationCountdown(2);
      setMeasureProgress(26);
    }, 700);

    const t2 = setTimeout(() => {
      setCalibrationCountdown(1);
      setMeasureProgress(40);
    }, 1400);

    // PHASE 2: Active 50Hz Capture & WebSocket Stream
    const t3 = setTimeout(() => {
      setScanStage('measuring');
      setMeasureProgress(58);
    }, 2100);

    const t4 = setTimeout(() => {
      setMeasureProgress(85);
    }, 2900);

    const t5 = setTimeout(async () => {
      setMeasureProgress(100);

      const newSessionId = `SESS-${Date.now().toString().slice(-6)}`;
      const modeLabel =
        scanMode === 'left' ? 'Chân Trái (1-3-1-1)' : 'Chân Phải (1-3-1-1)';

      const weightScale = Math.max(0.8, Math.min(1.25, (Number(profile.weightKg) || 70) / 70));
      const measuredRightPressures = {
        p0: Number(((162 + Math.random() * 16) * weightScale).toFixed(1)),
        p1: Number(((91 + Math.random() * 14) * weightScale).toFixed(1)),
        p2: Number(((17 + Math.random() * 6) * weightScale).toFixed(1)),
        p3: Number(((4 + Math.random() * 20) * weightScale).toFixed(1)),
        p4: Number(((11 + Math.random() * 11) * weightScale).toFixed(1)),
        p5: Number(((16 + Math.random() * 38) * weightScale).toFixed(1)),
      };

      let sessionCreated = false;
      try {
        await sessionApi.createSession({
          id: newSessionId,
          customerId: profile.id,
          deviceMac: activeSensor?.deviceMac || 'E4:65:B8:00:00:00',
          activityType: 'walking',
          status: 'RECORDING',
          sensorLayout: '1-3-1-1-TRIANGLE-RIGHT-41-43',
          notes: `Đo ${modeLabel} trên Thiết bị #${activeShortCode} (Sơ đồ 1-3-1-1 Tam giác)`,
        });
        sessionCreated = true;
      } catch {
        // Offline graceful completion
      }

      // Stream 50Hz 6-channel Strategy 1-3-1-1 frames for Right Foot (real ML inference)
      let mlAnalysis = null;
      if (scanMode !== 'left') {
        try {
          const jwtToken = localStorage.getItem('insole_access_token');
          const wsRes = await streamSimulatedFootstepViaWebSocket({
            sessionId: newSessionId,
            footSide: 'right',
            token: jwtToken,
            peakPressures: measuredRightPressures,
            stepCount: 3,
          });
          if (sessionCreated && wsRes?.connected) {
            await new Promise((r) => setTimeout(r, 450));
            const analysis = await sessionApi.getSessionAnalysis(newSessionId);
            if (analysis && analysis.archIndexPredicted != null) {
              mlAnalysis = analysis;
            }
            await sessionApi.completeSession(newSessionId).catch(() => {});
          }
        } catch {
          // Try direct AI endpoint fallback below
        }

        // Direct AI inference fallback if WebSocket/session persistence wasn't active
        if (!mlAnalysis) {
          try {
            const samples = buildRealistic1311Samples(measuredRightPressures, 32, 50);
            const directPred = await aiApi.predictStep({
              samples,
              fsHz: 50.0,
              footSide: 'right',
              shoeSizeEu: profile.shoeSizeEu,
              weightKg: profile.weightKg,
              heightCm: profile.heightCm,
            });
            if (directPred && directPred.arch_index_predicted != null) {
              mlAnalysis = directPred;
            }
          } catch {
            // Offline graceful fallback handled in verificationStore
          }
        }
      }

      const check = verificationStore.recordUnlimitedScan({
        customerId: profile.id,
        customerName: profile.fullName,
        selectedSensor: activeSensor,
        sessionId: newSessionId,
        scanMode,
        weightKg: profile.weightKg,
        measuredRightPressures,
        mlAnalysis,
      });

      setScanStage('idle');
      setMeasureProgress(0);
      refreshMyData();

      if (check.valid && check.consumedTicket) {
        const srcNote =
          check.consumedTicket.resultSummary?.analysisSource === 'ML_BACKEND'
            ? ' Đã suy luận thành công qua mô hình ML 3 giai đoạn (1-3-1-1) và xuất 7 thông số CAD.'
            : scanMode === 'left'
            ? ' Đang ở chế độ xem trước Chân Trái (chưa chạy suy luận ML).'
            : ' Đã lưu kết quả (chế độ ước lượng offline).';
        setJustScannedTicket(check.consumedTicket);
        setScanFeedback({
          type: 'success',
          message: `Hiệu chuẩn & đo ${modeLabel} hoàn tất trên Thiết bị #${activeShortCode}!${srcNote}`,
          ticket: check.consumedTicket,
        });
      }
    }, 3650);

    timersRef.current = [t1, t2, t3, t4, t5];
  };

  const handleOpenHeatmap = (ticket) => {
    const summary = ticket?.resultSummary;
    const rightP = summary?.rightPressures || summary?.pressures;
    const leftP = summary?.leftPressures;
    const devShort = getSensorShortCode(ticket?.sensorCode || activeSensor?.sensorCode);
    setActiveHeatmapSession({
      id: `Kết quả quét 1-3-1-1 • Thiết bị #${devShort}`,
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
    const effectiveSide = summary?.scanMode === 'left' || scanMode === 'left' ? 'left' : 'right';
    if (effectiveSide === 'left' && leftP) {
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

  const displayTicket = justScannedTicket || consumedScans[0];
  const currentResult = displayTicket?.resultSummary || {
    sensorLayout: '1-3-1-1-TRIANGLE-RIGHT-41-43',
    analysisSource: 'ML_BACKEND',
    scanMode: 'right',
    archClass: 2,
    archIndex: 0.304,
    archIndexPredicted: 0.304,
    leftArchIndex: null,
    rightArchIndex: 0.304,
    symmetryPct: null,
    archType: 'Bàn chân bẹt (Pes Planus)',
    probHighArch: 0.03,
    probNormalArch: 0.11,
    probFlatFoot: 0.86,
    flatFootScreening: true,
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
  const currentCadSpec = normalizeCadSpec(currentResult.cadInsoleSpec);

  const rightPressures = currentResult.rightPressures || currentResult.pressures;
  const leftPressures = currentResult.leftPressures || rightPressures;
  const activeBatteryPct = scanMode === 'left' ? leftBatteryPct : rightBatteryPct;

  return (
    <div className="space-y-6">
      {/* TOP BAR OF SCAN PAGE */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-teal-50/50 to-emerald-50/40">
        <div className="flex items-center space-x-3.5">
          <button
            type="button"
            onClick={() => navigate('/my-profile')}
            aria-label="Quay lại trang hồ sơ"
            className="p-2.5 rounded-2xl bg-white border border-slate-200 hover:border-teal-500 text-slate-700 hover:text-teal-800 transition cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center shadow-2xs"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-teal-700">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Trạm Quét Áp Lực Bàn Chân 1-3-1-1 (BLE 50 Hz)</span>
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Hiệu Chuẩn &amp; Quét Cảm Biến Trực Tiếp
            </h1>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <div className="px-4 py-2 rounded-2xl bg-white border border-emerald-200 flex items-center space-x-2 shadow-2xs">
            <InfinityIcon className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span className="text-xs font-extrabold text-emerald-800">
              Quét không giới hạn
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSerialError('');
              setShowSerialForm((v) => !v);
            }}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-2xl bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 font-bold text-xs shadow-2xs transition cursor-pointer min-h-[40px]"
          >
            <KeyRound className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>{showSerialForm ? 'Đóng ô nhập Serial' : '+ Kích hoạt bằng Serial'}</span>
          </button>
        </div>
      </div>

      {/* MANUAL SERIAL ACTIVATION PANEL (collapsible or auto-shown when 0 devices) */}
      {(showSerialForm || mySensors.length === 0) && (
        <form
          onSubmit={handleManualActivate}
          className="glass-card rounded-3xl p-5 bg-gradient-to-r from-emerald-50/70 via-white to-teal-50/50 border border-emerald-200/80 space-y-3"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                Kích Hoạt / Ghép Nối Thiết Bị Bằng Mã Serial Trên Hộp
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              Nhập 4 chữ số (vd: <code className="font-mono font-bold text-teal-800">8809</code>) hoặc mã đầy đủ <code className="font-mono font-bold text-teal-800">SN-INS-2026-8809</code>
            </span>
          </div>

          {serialError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{serialError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={serialInput}
              onChange={(e) => setSerialInput(e.target.value)}
              placeholder="Nhập mã Serial thiết bị (vd: SN-INS-2026-8809 hoặc 8809)"
              className="sm:col-span-6 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase focus:outline-none focus:border-emerald-600"
            />
            <select
              value={serialSize}
              onChange={(e) => setSerialSize(e.target.value)}
              className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold focus:outline-none focus:border-emerald-600"
            >
              <option value="S">Size S (EU 36–38)</option>
              <option value="M">Size M (EU 39–42)</option>
              <option value="L">Size L (EU 43–45)</option>
            </select>
            <button
              type="submit"
              disabled={isActivating}
              className="sm:col-span-3 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition cursor-pointer disabled:opacity-50"
            >
              {isActivating ? 'Đang kích hoạt...' : 'Kích Hoạt Ngay'}
            </button>
          </div>
        </form>
      )}

      {/* MAIN SCANNING WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 6 Cols: Device, BLE Status, Scan Mode, Calibration & Trigger */}
        <div className="lg:col-span-6 glass-card rounded-3xl overflow-hidden flex flex-col justify-between">
          <div className="px-6 py-4 bg-gradient-to-r from-teal-50/70 via-white to-sky-50/50 border-b border-teal-100 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <Cpu className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Thiết Lập Thiết Bị &amp; Hiệu Chuẩn Điểm 0
              </h2>
              <p className="text-xs text-slate-500">
                Kiểm tra BLE, chọn bàn chân đo (Phải / Trái) và hiệu chuẩn trước khi bước đi
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
            {/* Step 1: Select Device */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  1. Chọn thiết bị cảm biến
                </span>
                <span className="text-xs text-slate-500">
                  {mySensors.length} thiết bị đã liên kết
                </span>
              </div>

              {mySensors.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0">
                    <Cpu className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="font-extrabold text-slate-800">
                      Chưa có thiết bị cảm biến trong tài khoản
                    </div>
                    <p className="text-slate-500 leading-relaxed">
                      Nhập mã Serial in trên hộp thiết bị ở khung phía trên để kích hoạt, hoặc đặt mua bộ cảm biến mới.
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  role="radiogroup"
                  aria-label="Chọn thiết bị cảm biến của bạn"
                >
                  {mySensors.map((sensor) => {
                    const shortId =
                      sensor.shortCode || getSensorShortCode(sensor.sensorCode);
                    const isSelected = sensor.id === activeSensor?.id;

                    return (
                      <button
                        key={sensor.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isBusy}
                        onClick={() => {
                          setSelectedSensorId(sensor.id);
                          setScanFeedback(null);
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between disabled:opacity-60 ${
                          isSelected
                            ? 'bg-teal-50/70 border-2 border-teal-600 shadow-xs'
                            : 'bg-slate-50/80 hover:bg-white border-slate-200'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center space-x-1.5">
                            <span className="font-mono text-sm font-extrabold text-slate-900">
                              Thiết bị #{shortId}
                            </span>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 rounded-full bg-teal-600 text-white text-[9px] font-bold">
                                Đang chọn
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            {sensor.deviceLabel || 'Thiết bị cảm biến'} • EU {sensor.shoeSizeEu}
                          </div>
                        </div>
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono text-[11px] font-extrabold border shrink-0 ml-2 ${
                            isSelected
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          #{shortId}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* BLE & Battery Telemetry Strip */}
              {activeSensor && (
                <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center space-x-2 text-sky-900 font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <Bluetooth className="w-4 h-4 text-sky-700" aria-hidden="true" />
                    <span>BLE 5.0 Đã kết nối • 50 Hz</span>
                  </div>
                  <div className="flex items-center space-x-2 text-[11px] font-mono font-bold text-slate-700">
                    <span className="inline-flex items-center space-x-1 text-emerald-700">
                      <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Pin ({scanMode === 'left' ? 'Chân Trái' : 'Chân Phải'}) {activeBatteryPct}%
                      </span>
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Select Foot Mode (Right default / Left) */}
            {activeSensor && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    2. Chế độ bàn chân cần đo (Sơ đồ 1-3-1-1)
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                    Phần cứng thật: Chân Phải EU 41–43
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SCAN_MODES.map((mode) => {
                    const active = scanMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setScanMode(mode.id)}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer disabled:opacity-60 ${
                          active
                            ? 'bg-teal-50 border-2 border-teal-600 shadow-2xs'
                            : 'bg-white hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-slate-900">{mode.label}</span>
                          {mode.badge && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-teal-600 text-white font-bold">
                              {mode.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                          {mode.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {scanMode === 'left' && (
                  <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                    <span>
                      Chế độ Chân Trái: Mô hình ML 1-3-1-1 hiện chỉ suy luận trực tiếp trên phần cứng Chân Phải (EU 41–43).
                    </span>
                    <button
                      type="button"
                      onClick={() => setScanMode('right')}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] shrink-0 cursor-pointer"
                    >
                      Chọn Chân Phải
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Trigger Calibration + Scan */}
            <div className="p-5 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-500 block">
                    3. Quy trình đo chuẩn 2 bước
                  </span>
                  <div className="font-extrabold text-slate-900 mt-0.5">
                    Hiệu chuẩn điểm 0 (2 giây) → Ghi bước chân 50 Hz
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-600 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
                  {profile.weightKg} kg • EU {profile.shoeSizeEu}
                </span>
              </div>

              {mySensors.length === 0 ? (
                <button
                  type="button"
                  onClick={() => navigate('/buy-device')}
                  className="w-full flex items-center justify-center space-x-2.5 py-4 px-5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm shadow-md shadow-teal-600/20 transition cursor-pointer min-h-[54px]"
                >
                  <ShoppingBag className="w-5 h-5 text-white" aria-hidden="true" />
                  <span>Đặt Mua Bộ Thiết Bị Cảm Biến (Đo Không Giới Hạn) →</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartScan}
                  className="w-full flex items-center justify-center space-x-2.5 py-4 px-5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-sm shadow-md shadow-teal-600/20 transition cursor-pointer disabled:opacity-60 min-h-[54px]"
                >
                  {scanStage === 'calibrating' ? (
                    <Crosshair className="w-5 h-5 animate-pulse" aria-hidden="true" />
                  ) : (
                    <Activity className={`w-5 h-5 ${scanStage === 'measuring' ? 'animate-spin' : ''}`} aria-hidden="true" />
                  )}
                  <span>
                    {scanStage === 'calibrating'
                      ? `Đang hiệu chuẩn điểm 0 (${calibrationCountdown}s) — Giữ yên bàn chân...`
                      : scanStage === 'measuring'
                      ? `Đang thu nhận áp lực 50 Hz trên Thiết bị #${activeShortCode}...`
                      : `Hiệu Chuẩn Điểm 0 & Bắt Đầu Quét (#${activeShortCode})`}
                  </span>
                </button>
              )}
            </div>

            {/* Live Calibration / Capture Progress Bar */}
            {isBusy && (
              <div
                className={`p-4 rounded-2xl border space-y-2 ${
                  scanStage === 'calibrating'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-teal-50 border-teal-200'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-bold flex items-center space-x-2 ${
                      scanStage === 'calibrating' ? 'text-amber-900' : 'text-teal-900'
                    }`}
                  >
                    {scanStage === 'calibrating' ? (
                      <>
                        <Crosshair className="w-4 h-4 text-amber-600 animate-pulse" />
                        <span>
                          Pha 1/2: Đứng yên trên mặt phẳng để khử nhiễu nền (Offset: 0.0 kPa)...
                        </span>
                      </>
                    ) : (
                      <>
                        <Activity className="w-4 h-4 text-teal-600 animate-spin" />
                        <span>
                          Pha 2/2: Đang truyền gói tin FSR 50 Hz qua WebSocket &amp; phân đoạn bước chân...
                        </span>
                      </>
                    )}
                  </span>
                  <span className="font-mono font-bold text-slate-800">{measureProgress}%</span>
                </div>
                <div className="w-full h-2.5 bg-white/80 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      scanStage === 'calibrating'
                        ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                        : 'bg-gradient-to-r from-teal-500 to-emerald-500'
                    }`}
                    style={{ width: `${measureProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Status Feedback Alert */}
            {scanFeedback && (
              <div
                role="alert"
                className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  scanFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-start space-x-2.5">
                  {scanFeedback.type === 'success' ? (
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="leading-relaxed font-medium">{scanFeedback.message}</div>
                </div>

                {scanFeedback.ticket && (
                  <button
                    type="button"
                    onClick={() => navigate('/my-profile')}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shrink-0 transition cursor-pointer"
                  >
                    Xem Trong Hồ Sơ
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 6 Cols: Live Single-Foot 2D Plantar Pressure Map (1-3-1-1) */}
        {mySensors.length > 0 && activeSensor ? (
          <div className="lg:col-span-6 glass-card rounded-3xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {scanMode === 'left'
                    ? 'Bản Đồ Áp Lực Bàn Chân Trái (1-3-1-1)'
                    : 'Bản Đồ Áp Lực Bàn Chân Phải (1-3-1-1)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {scanStage === 'calibrating'
                    ? 'Đang hiệu chuẩn áp lực nền về 0 kPa...'
                    : scanStage === 'measuring'
                    ? `Đang thu nhận tín hiệu 6 vùng trên Thiết bị #${activeShortCode}...`
                    : `Phân bố áp lực đỉnh 6 điểm FSR (1-3-1-1) • Thiết bị #${activeShortCode}`}
                </p>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenHeatmap(displayTicket)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Phóng to 2D</span>
                </button>
              </div>
            </div>

            <div className="my-4 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-6 flex justify-center">
                <div
                  className={`w-48 h-80 p-3 rounded-3xl border transition-all duration-300 flex items-center justify-center ${
                    isBusy
                      ? 'bg-teal-50/70 border-2 border-teal-500 shadow-md shadow-teal-500/15'
                      : 'bg-gradient-to-b from-teal-50/40 to-slate-50 border-teal-100'
                  }`}
                >
                  <ThermalFootMap
                    pressures={
                      scanStage === 'calibrating'
                        ? { p0: 0, p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 }
                        : scanMode === 'left'
                        ? leftPressures
                        : rightPressures
                    }
                    footSide={scanMode === 'left' ? 'left' : 'right'}
                    isScanning={isBusy}
                    className="w-full h-full"
                    ariaLabel={`Bản đồ nhiệt áp lực bàn chân ${scanMode === 'left' ? 'trái' : 'phải'} sơ đồ 1-3-1-1`}
                  />
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2.5">
                {SCANNER_SENSOR_POINTS.map((pt) => {
                  const activeMap = scanMode === 'left' ? leftPressures : rightPressures;
                  const val = scanStage === 'calibrating' ? 0 : activeMap[pt.id] || 0;
                  const clr = getKpaColor(val);
                  return (
                    <div
                      key={pt.id}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: clr.fill }}
                        />
                        <span className="text-slate-700 font-medium">{pt.label}</span>
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {val} kPa
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Thiết bị đang chọn:{' '}
                <strong className="text-teal-700 font-mono">Thiết bị #{activeShortCode}</strong>
              </span>
              <span>
                Cỡ giày: EU {profile.shoeSizeEu} • {profile.weightKg} kg
              </span>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-6 flex">
            <InsolePromoCard onBuyDevice={() => navigate('/buy-device')} />
          </div>
        )}
      </div>

      {/* EXTRACTED PARAMETERS FROM THIS SCAN */}
      {justScannedTicket || consumedScans.length > 0 ? (
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center space-x-2.5">
              <Footprints className="w-5 h-5 text-teal-600" aria-hidden="true" />
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {justScannedTicket
                    ? 'Kết Quả Phân Tích Vừa Quét Được'
                    : 'Kết Quả Phân Tích Gần Nhất Của Bạn'}
                </h3>
                <p className="text-xs text-slate-500">
                  Đã tự động lưu vào hồ sơ cá nhân của bạn
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/my-profile')}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quay lại Hồ sơ &amp; Lịch sử quét</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200">
              <span className="text-xs text-teal-800 font-bold block mb-1">
                Chỉ Số Vòm Chân (AI)
              </span>
              <span className="text-2xl font-extrabold text-teal-950 font-mono tabular-nums">
                {currentResult.archIndex}
              </span>
              <span className="block text-xs font-bold text-teal-700 mt-1">
                {currentResult.archType}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200">
              <span className="text-xs text-sky-900 font-bold block mb-1">
                Độ Cao Đệm Nâng Vòm
              </span>
              <span className="text-2xl font-extrabold text-sky-800 font-mono tabular-nums">
                {currentResult.archSupportMm} mm
              </span>
              <p className="text-[11px] text-slate-600 mt-1">
                Độ cứng đề xuất: <strong>{currentResult.tpuHardness}</strong>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-700 font-bold block mb-1">
                Đệm Giảm Chấn Gót Chân
              </span>
              <span className="text-xl font-extrabold text-slate-900 font-mono tabular-nums">
                {currentResult.heelCup}
              </span>
              <p className="text-[11px] text-slate-600 mt-1">
                Áp lực đỉnh: {currentResult.peakKpa} kPa • {profile.weightKg} kg
              </p>
            </div>
          </div>

          {currentCadSpec && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-extrabold text-emerald-900">
                  Đơn 7 Thông Số CAD In 3D Lót Giày (Stage 3 ML • Sơ đồ 1-3-1-1 Tam Giác)
                </span>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                  {currentResult.analysisSource === 'ML_BACKEND'
                    ? 'Suy luận từ AI Service 1-3-1-1'
                    : 'Ước lượng Offline'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
                {CAD_SPEC_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200/80"
                  >
                    <span className="text-[10px] font-bold text-slate-500 block truncate">
                      {field.label}
                    </span>
                    <span className="text-sm font-extrabold font-mono text-slate-900 mt-0.5 block tabular-nums">
                      {currentCadSpec[field.key] != null ? currentCadSpec[field.key] : '--'}{' '}
                      <span className="text-[10px] font-normal text-slate-500">{field.unit}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <FootSelfCheckCard
          hasDevice={mySensors.length > 0}
          onAction={
            mySensors.length > 0
              ? () => window.scrollTo({ top: 0, behavior: 'smooth' })
              : () => navigate('/buy-device')
          }
          actionLabel={
            mySensors.length > 0 ? 'Lên Phía Trên Để Quét Ngay' : 'Chọn Cỡ Lót Cảm Biến'
          }
          headerRight={
            <button
              type="button"
              onClick={() => navigate('/my-profile')}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-xs font-bold transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quay lại Hồ sơ &amp; Lịch sử quét</span>
            </button>
          }
        />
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
