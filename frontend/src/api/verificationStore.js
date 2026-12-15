// Shared Verification Store for Sensor Devices, Shared Customer Measurement Wallet & QR Payment Top-Up
// Persists in localStorage so Admin management, QR payment checkout, and Customer 1-click scan stay synchronized.

const SENSORS_STORAGE_KEY = 'smart_insole_sensors_v2';
const TICKETS_STORAGE_KEY = 'smart_insole_tickets_v2';
const PAYMENTS_STORAGE_KEY = 'smart_insole_payments_v2';
const BIOMETRIC_PROFILE_KEY = 'smart_insole_biometric_profiles_v1';

const SIZE_TO_EU = {
  S: 37.5,
  M: 41.0,
  L: 44.0,
};

const computeArchIndex = (p) => {
  const total = (p.p0 || 0) + (p.p1 || 0) + (p.p2 || 0) + (p.p3 || 0) + (p.p4 || 0) + (p.p5 || 0);
  if (total <= 0) return 0.24;
  return Number((((p.p4 || 0) + (p.p5 || 0)) / total).toFixed(2));
};

const classifyArch = (ai) => {
  if (ai > 0.26) return 'Bàn chân bẹt (Pes Planus)';
  if (ai < 0.21) return 'Vòm bàn chân cao (Pes Cavus)';
  return 'Vòm bàn chân cân bằng (Normal Arch)';
};

const computeSymmetryPct = (leftP, rightP) => {
  const lTotal = Object.values(leftP).reduce((a, b) => a + (Number(b) || 0), 0);
  const rTotal = Object.values(rightP).reduce((a, b) => a + (Number(b) || 0), 0);
  const denom = Math.max(lTotal, rTotal, 1);
  return Number(Math.max(0, Math.min(100, (1 - Math.abs(lTotal - rTotal) / denom) * 100)).toFixed(1));
};

// Base32 Crockford alphabet (excludes I, L, O, U to avoid visual ambiguity)
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const generateSecureTicketCode = () => {
  const bytes = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 12; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let raw = '';
  for (let i = 0; i < 12; i += 1) {
    raw += CROCKFORD_ALPHABET[bytes[i] % CROCKFORD_ALPHABET.length];
  }
  return `MEAS-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
};

export const generateSensorSerial = () => {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SN-INS-2026-${num}`;
};

// Extract 4-digit short code from hardware sensor serial (e.g. "SN-INS-2026-8801" -> "8801")
export const getSensorShortCode = (sensorCode) => {
  const clean = (sensorCode || '').trim().toUpperCase();
  if (!clean) return '0000';
  const parts = clean.split('-');
  const lastSegment = parts[parts.length - 1] || clean;
  return lastSegment.slice(-4);
};

// Compute deterministic short hash preview (simulating SHA-256 backend digest)
export const computeCodeDigest = (code) => {
  const normalized = (code || '').trim().toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
  return `sha256:${hex}...${normalized.slice(-4)}`;
};

const INITIAL_SENSORS = [
  {
    id: 'SENS-01',
    sensorCode: 'SN-INS-2026-8801',
    shortCode: '8801',
    deviceLabel: 'Lót Giày Thể Thao',
    deviceMac: 'E4:65:B8:1A:2B:3C',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    shoeSizeEu: 42.0,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-10-24T08:30:00',
  },
  {
    id: 'SENS-01B',
    sensorCode: 'SN-INS-2026-8905',
    shortCode: '8905',
    deviceLabel: 'Lót Giày Công Sở',
    deviceMac: 'E4:65:B8:1A:9F:05',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    shoeSizeEu: 42.5,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-11-02T14:20:00',
  },
  {
    id: 'SENS-02',
    sensorCode: 'SN-INS-2026-8802',
    shortCode: '8802',
    deviceLabel: 'Lót Giày Cá Nhân',
    deviceMac: 'E4:65:B8:4D:5E:6F',
    customerId: 'CUST-8802',
    customerName: 'Trần Thị Thu Hà',
    shoeSizeEu: 37.5,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-10-25T10:15:00',
  },
  {
    id: 'SENS-03',
    sensorCode: 'SN-INS-2026-8803',
    shortCode: '8803',
    deviceLabel: 'Lót Giày Y Khoa',
    deviceMac: 'E4:65:B8:7A:8B:9C',
    customerId: 'CUST-8803',
    customerName: 'Nguyễn Văn Minh',
    shoeSizeEu: 41.0,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-10-26T14:00:00',
  },
  {
    id: 'SENS-04',
    sensorCode: 'SN-INS-2026-8804',
    shortCode: '8804',
    deviceLabel: 'Lót Giày Chạy Bộ',
    deviceMac: 'E4:65:B8:9D:0E:1F',
    customerId: 'CUST-8804',
    customerName: 'Phạm Quỳnh Anh',
    shoeSizeEu: 36.5,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-10-27T09:45:00',
  },
];

const INITIAL_TICKETS = [
  {
    id: 'TCK-2026-001',
    code: 'MEAS-9F4A-7C2E-1B8D',
    codeHash: computeCodeDigest('MEAS-9F4A-7C2E-1B8D'),
    sensorCode: 'SN-INS-2026-8801',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'CONSUMED', // ISSUED | RESERVED | CONSUMED
    sessionId: 'SESS-2026-001',
    createdAt: '2026-10-25T18:00:00',
    consumedAt: '2026-10-26T09:22:00',
    resultSummary: {
      scanMode: 'both',
      archIndex: 0.28,
      leftArchIndex: 0.27,
      rightArchIndex: 0.28,
      symmetryPct: 93.4,
      archType: 'Bàn chân bẹt độ II (Flatfoot)',
      archSupportMm: 18.5,
      tpuHardness: 'TPU Shore 92A',
      heelCup: 'PORON® 4mm',
      peakKpa: 280,
      steps: 42,
      pressures: { p0: 280, p1: 240, p2: 210, p3: 160, p4: 98, p5: 72 },
      leftPressures: { p0: 268, p1: 226, p2: 198, p3: 156, p4: 92, p5: 68 },
      rightPressures: { p0: 280, p1: 240, p2: 210, p3: 160, p4: 98, p5: 72 },
    },
  },
  {
    id: 'TCK-2026-002',
    code: 'MEAS-3K8P-5M2W-9R4T',
    codeHash: computeCodeDigest('MEAS-3K8P-5M2W-9R4T'),
    sensorCode: 'SN-INS-2026-8905',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'CONSUMED',
    sessionId: 'SESS-2026-002',
    createdAt: '2026-10-27T20:00:00',
    consumedAt: '2026-10-28T14:40:00',
    resultSummary: {
      scanMode: 'both',
      archIndex: 0.23,
      leftArchIndex: 0.22,
      rightArchIndex: 0.23,
      symmetryPct: 96.8,
      archType: 'Vòm Cân Bằng (Đã hiệu chuẩn)',
      archSupportMm: 18.0,
      tpuHardness: 'TPU Shore 90A',
      heelCup: 'PORON® 4mm',
      peakKpa: 245,
      steps: 65,
      pressures: { p0: 245, p1: 225, p2: 195, p3: 165, p4: 74, p5: 68 },
      leftPressures: { p0: 238, p1: 218, p2: 190, p3: 162, p4: 71, p5: 65 },
      rightPressures: { p0: 245, p1: 225, p2: 195, p3: 165, p4: 74, p5: 68 },
    },
  },
  {
    id: 'TCK-2026-003',
    code: 'MEAS-8H2N-4V7Q-6X9B',
    codeHash: computeCodeDigest('MEAS-8H2N-4V7Q-6X9B'),
    sensorCode: 'SHARED_WALLET',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'ISSUED',
    sessionId: null,
    createdAt: '2026-11-10T09:00:00',
    consumedAt: null,
    resultSummary: null,
  },
  {
    id: 'TCK-2026-003B',
    code: 'MEAS-2W9K-7R3P-5X1V',
    codeHash: computeCodeDigest('MEAS-2W9K-7R3P-5X1V'),
    sensorCode: 'SHARED_WALLET',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'ISSUED',
    sessionId: null,
    createdAt: '2026-11-11T09:15:00',
    consumedAt: null,
    resultSummary: null,
  },
  {
    id: 'TCK-2026-004',
    code: 'MEAS-5G7J-1D9S-4P6M',
    codeHash: computeCodeDigest('MEAS-5G7J-1D9S-4P6M'),
    sensorCode: 'SHARED_WALLET',
    customerId: 'CUST-8802',
    customerName: 'Trần Thị Thu Hà',
    status: 'ISSUED',
    sessionId: null,
    createdAt: '2026-11-10T10:30:00',
    consumedAt: null,
    resultSummary: null,
  },
];

export const verificationStore = {
  getSensors: () => {
    try {
      const raw = localStorage.getItem(SENSORS_STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(INITIAL_SENSORS));
        return INITIAL_SENSORS;
      }
      return JSON.parse(raw).map((s) => ({
        ...s,
        shortCode: s.shortCode || getSensorShortCode(s.sensorCode),
      }));
    } catch {
      return INITIAL_SENSORS;
    }
  },

  // Returns all hardware sensors owned by a customer (supports 1, 2, or more devices)
  getSensorsByCustomerId: (customerId) => {
    if (!customerId) return [];
    const sensors = verificationStore.getSensors();
    return sensors.filter((s) => s.customerId === customerId);
  },

  // Returns primary sensor for backward compatibility
  getSensorByCustomerId: (customerId) => {
    const list = verificationStore.getSensorsByCustomerId(customerId);
    return list[0] || null;
  },

  upsertSensorForCustomer: (
    customer,
    customSensorCode,
    customMac,
    secondSensorCode = ''
  ) => {
    const sensors = verificationStore.getSensors();
    const cleanPrimary = (customSensorCode || '').trim().toUpperCase() || generateSensorSerial();
    const existingIdx = sensors.findIndex(
      (s) => s.customerId === customer.id && s.sensorCode.toUpperCase() === cleanPrimary
    );
    const fallbackIdx =
      existingIdx >= 0 ? existingIdx : sensors.findIndex((s) => s.customerId === customer.id);

    const sensorRecord = {
      id:
        fallbackIdx >= 0
          ? sensors[fallbackIdx].id
          : `SENS-${Date.now().toString().slice(-4)}`,
      sensorCode: cleanPrimary,
      shortCode: getSensorShortCode(cleanPrimary),
      deviceLabel:
        fallbackIdx >= 0 && sensors[fallbackIdx].deviceLabel
          ? sensors[fallbackIdx].deviceLabel
          : 'Thiết Bị Cảm Biến #1',
      deviceMac:
        customMac ||
        (fallbackIdx >= 0 ? sensors[fallbackIdx].deviceMac : 'E4:65:B8:3F:9A:1C'),
      customerId: customer.id,
      customerName: customer.fullName,
      shoeSizeEu: customer.shoeSizeEu || 41.0,
      firmware: 'v2.4.1-FSR50Hz',
      status: 'ACTIVE',
      activatedAt:
        fallbackIdx >= 0 ? sensors[fallbackIdx].activatedAt : new Date().toISOString(),
    };

    if (fallbackIdx >= 0) {
      sensors[fallbackIdx] = sensorRecord;
    } else {
      sensors.unshift(sensorRecord);
    }

    // Optional 2nd sensor if Admin assigned a second device to this customer
    const cleanSecond = (secondSensorCode || '').trim().toUpperCase();
    if (cleanSecond && cleanSecond !== cleanPrimary) {
      const existsSecond = sensors.some(
        (s) => s.customerId === customer.id && s.sensorCode.toUpperCase() === cleanSecond
      );
      if (!existsSecond) {
        sensors.push({
          id: `SENS-${Date.now().toString().slice(-4)}-B`,
          sensorCode: cleanSecond,
          shortCode: getSensorShortCode(cleanSecond),
          deviceLabel: 'Thiết Bị Cảm Biến #2',
          deviceMac: 'E4:65:B8:7C:4D:2E',
          customerId: customer.id,
          customerName: customer.fullName,
          shoeSizeEu: customer.shoeSizeEu || 41.0,
          firmware: 'v2.4.1-FSR50Hz',
          status: 'ACTIVE',
          activatedAt: new Date().toISOString(),
        });
      }
    }

    try {
      localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(sensors));
    } catch {
      // ignore storage errors
    }
    return sensorRecord;
  },

  addAdditionalSensorForCustomer: (customer, customSensorCode, deviceLabel = '') => {
    const sensors = verificationStore.getSensors();
    const cleanCode = (customSensorCode || '').trim().toUpperCase() || generateSensorSerial();
    const customerSensors = sensors.filter((s) => s.customerId === customer.id);

    const newSensor = {
      id: `SENS-${Date.now().toString().slice(-4)}-${customerSensors.length + 1}`,
      sensorCode: cleanCode,
      shortCode: getSensorShortCode(cleanCode),
      deviceLabel: deviceLabel || `Thiết Bị Cảm Biến #${customerSensors.length + 1}`,
      deviceMac: `E4:65:B8:9A:${Math.floor(10 + Math.random() * 89)}:${Math.floor(
        10 + Math.random() * 89
      )}`,
      customerId: customer.id,
      customerName: customer.fullName,
      shoeSizeEu: customer.shoeSizeEu || 42.0,
      firmware: 'v2.4.1-FSR50Hz',
      status: 'ACTIVE',
      activatedAt: new Date().toISOString(),
    };

    const updated = [...sensors, newSensor];
    try {
      localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    return newSensor;
  },

  getTickets: () => {
    try {
      const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(INITIAL_TICKETS));
        return INITIAL_TICKETS;
      }
      return JSON.parse(raw);
    } catch {
      return INITIAL_TICKETS;
    }
  },

  getTicketsByCustomer: (customerId) => {
    return verificationStore
      .getTickets()
      .filter((t) => !customerId || t.customerId === customerId);
  },

  // Returns shared wallet available scan count for the customer account
  getAvailableCreditCount: (customerId) => {
    return verificationStore
      .getTicketsByCustomer(customerId)
      .filter((t) => t.status === 'ISSUED').length;
  },

  issueTicket: ({ customerId, customerName, sensorCode = 'SHARED_WALLET', quantity = 1 }) => {
    const tickets = verificationStore.getTickets();
    const createdList = [];
    const count = Math.max(1, Math.min(20, Number(quantity) || 1));

    for (let i = 0; i < count; i += 1) {
      const code = generateSecureTicketCode();
      const newTicket = {
        id: `TCK-${Date.now().toString().slice(-5)}-${i + 1}`,
        code,
        codeHash: computeCodeDigest(code),
        sensorCode: (sensorCode || 'SHARED_WALLET').trim().toUpperCase(),
        customerId: customerId || 'CUST-8801',
        customerName: customerName || 'Khách hàng',
        status: 'ISSUED',
        sessionId: null,
        createdAt: new Date().toISOString(),
        consumedAt: null,
        resultSummary: null,
      };
      createdList.push(newTicket);
    }

    const updated = [...createdList, ...tickets];
    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    return createdList;
  },

  // 1-Click Shared Wallet Measurement Consumption (Customer does NOT see or enter token codes)
  consumeOneCreditFromWallet: ({ customerId, selectedSensor, sessionId }) => {
    const tickets = verificationStore.getTickets();
    // Find an unused credit in this customer's shared wallet
    const unusedIdx = tickets.findIndex(
      (t) => t.customerId === customerId && t.status === 'ISSUED'
    );

    if (unusedIdx < 0) {
      return {
        valid: false,
        errorCode: 'NO_CREDITS',
        message:
          'Ví lượt đo của bạn đã hết (0 lần quét). Vui lòng quét mã QR thanh toán để mua thêm lượt quét mới.',
      };
    }

    const sensorCode = selectedSensor?.sensorCode || 'SN-INS-2026-8801';
    const targetTicket = tickets[unusedIdx];

    const defaultPressures = {
      p0: Math.round(248 + Math.random() * 38),
      p1: Math.round(218 + Math.random() * 32),
      p2: Math.round(192 + Math.random() * 28),
      p3: Math.round(152 + Math.random() * 22),
      p4: Math.round(80 + Math.random() * 24),
      p5: Math.round(64 + Math.random() * 16),
    };
    const total = Object.values(defaultPressures).reduce((a, b) => a + b, 0);
    const ai = Number(((defaultPressures.p4 + defaultPressures.p5) / total).toFixed(2));

    const resultSummary = {
      archIndex: ai,
      archType:
        ai > 0.26
          ? 'Bàn chân bẹt nhẹ (Flexible Flatfoot)'
          : ai < 0.18
          ? 'Vòm bàn chân cao (Pes Cavus)'
          : 'Vòm bàn chân cân bằng (Normal Arch)',
      archSupportMm: ai > 0.26 ? 18.5 : ai < 0.18 ? 14.0 : 16.0,
      tpuHardness: ai > 0.26 ? 'TPU Shore 92A' : 'TPU Shore 88A',
      heelCup: 'PORON® 4mm',
      peakKpa: Math.max(...Object.values(defaultPressures)),
      steps: Math.round(46 + Math.random() * 22),
      pressures: defaultPressures,
    };

    const consumedTicket = {
      ...targetTicket,
      sensorCode,
      status: 'CONSUMED',
      sessionId: sessionId || `SESS-${Date.now().toString().slice(-6)}`,
      consumedAt: new Date().toISOString(),
      resultSummary,
    };

    tickets[unusedIdx] = consumedTicket;

    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }

    const remainingCredits = tickets.filter(
      (t) => t.customerId === customerId && t.status === 'ISSUED'
    ).length;

    return {
      valid: true,
      consumedTicket,
      remainingCredits,
    };
  },

  // Complete a Web QR Payment Order and automatically credit +N scans into the customer's shared wallet
  completeQrPaymentOrder: ({
    customerId,
    customerName,
    quantity = 1,
    amountVnd = 50000,
    orderCode,
  }) => {
    const issued = verificationStore.issueTicket({
      customerId,
      customerName,
      sensorCode: 'SHARED_WALLET',
      quantity,
    });

    const paymentRecord = {
      id: `PAY-${Date.now().toString().slice(-6)}`,
      orderCode: orderCode || `ORD-${Date.now().toString().slice(-6)}`,
      customerId,
      customerName,
      quantity: Number(quantity) || 1,
      amountVnd: Number(amountVnd) || 50000,
      status: 'PAID',
      paidAt: new Date().toISOString(),
    };

    try {
      const raw = localStorage.getItem(PAYMENTS_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      localStorage.setItem(PAYMENTS_STORAGE_KEY, JSON.stringify([paymentRecord, ...list]));
    } catch {
      // ignore
    }

    const newBalance = verificationStore.getAvailableCreditCount(customerId);
    return {
      paymentRecord,
      addedCredits: issued.length,
      newBalance,
    };
  },

  revokeTicket: (ticketId) => {
    const tickets = verificationStore.getTickets().filter((t) => t.id !== ticketId);
    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }
    return tickets;
  },

  // Sync device list fetched from payment-service backend into local cache
  syncDevicesFromBackend: (customerId, backendDevices = [], customerName = 'Khách hàng') => {
    if (!customerId || !Array.isArray(backendDevices) || backendDevices.length === 0) {
      return verificationStore.getSensorsByCustomerId(customerId);
    }
    const allSensors = verificationStore.getSensors();
    const existingByCode = new Map(
      allSensors.map((s) => [(s.sensorCode || '').toUpperCase(), s])
    );

    const mapped = backendDevices.map((d) => {
      const code = (d.sensorCode || '').toUpperCase();
      const prev = existingByCode.get(code);
      return {
        id: d.id || prev?.id || `SENS-${getSensorShortCode(code)}`,
        sensorCode: code,
        shortCode: d.shortCode || getSensorShortCode(code),
        deviceLabel: d.deviceLabel || prev?.deviceLabel || `Cảm biến SoleSense (Size ${d.deviceSize || 'M'})`,
        deviceMac: prev?.deviceMac || `E4:65:B8:20:${getSensorShortCode(code).slice(0, 2)}:${getSensorShortCode(code).slice(2, 4)}`,
        customerId: d.customerId || customerId,
        customerName: prev?.customerName || customerName,
        deviceSize: d.deviceSize || prev?.deviceSize || 'M',
        shoeSizeEu: d.shoeSizeEu || prev?.shoeSizeEu || SIZE_TO_EU[d.deviceSize] || 41.0,
        firmware: prev?.firmware || 'v2.4.1-FSR50Hz',
        status: d.status || 'ACTIVE',
        orderCode: d.orderCode || prev?.orderCode || '',
        activatedAt: d.createdAt || prev?.activatedAt || new Date().toISOString(),
      };
    });

    const others = allSensors.filter((s) => s.customerId !== customerId);
    const merged = [...mapped, ...others];
    try {
      localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    return mapped;
  },

  // Manual activation by Serial code (supports 4-digit short code like "8809" or full "SN-INS-2026-8809")
  activateDeviceBySerial: ({
    customerId,
    customerName = 'Khách hàng',
    rawSerial,
    deviceSize = 'M',
    deviceLabel = '',
  }) => {
    const clean = (rawSerial || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!clean) {
      return {
        ok: false,
        message: 'Vui lòng nhập mã Serial thiết bị (vd: 8809 hoặc SN-INS-2026-8809).',
      };
    }

    let sensorCode;
    let shortCode;
    if (/^\d{4,6}$/.test(clean)) {
      shortCode = clean.slice(-4);
      sensorCode = `SN-INS-2026-${clean}`;
    } else if (/^SN-[A-Z0-9-]+$/.test(clean)) {
      sensorCode = clean;
      shortCode = getSensorShortCode(clean);
    } else {
      return {
        ok: false,
        message: 'Định dạng Serial không hợp lệ. Nhập 4 chữ số (vd: 8809) hoặc SN-INS-2026-XXXX.',
      };
    }

    const sensors = verificationStore.getSensors();
    const existing = sensors.find((s) => (s.sensorCode || '').toUpperCase() === sensorCode);
    if (existing) {
      if (existing.customerId === customerId) {
        return {
          ok: true,
          alreadyLinked: true,
          device: existing,
          message: `Thiết bị #${existing.shortCode} đã có sẵn trong tài khoản của bạn.`,
        };
      }
      return {
        ok: false,
        message: `Mã thiết bị ${sensorCode} đã được kích hoạt trên tài khoản khác.`,
      };
    }

    const sizeKey = SIZE_TO_EU[deviceSize] ? deviceSize : 'M';
    const newSensor = {
      id: `SENS-${Date.now().toString().slice(-5)}`,
      sensorCode,
      shortCode,
      deviceLabel: deviceLabel.trim() || `Cảm biến SoleSense (Size ${sizeKey})`,
      deviceMac: `E4:65:B8:5C:${shortCode.slice(0, 2)}:${shortCode.slice(2, 4)}`,
      customerId,
      customerName,
      deviceSize: sizeKey,
      shoeSizeEu: SIZE_TO_EU[sizeKey] || 41.0,
      firmware: 'v2.4.1-FSR50Hz',
      status: 'ACTIVE',
      orderCode: 'MANUAL-ACTIVATE',
      activatedAt: new Date().toISOString(),
    };

    const updated = [newSensor, ...sensors];
    try {
      localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    return {
      ok: true,
      alreadyLinked: false,
      device: newSensor,
      message: `Kích hoạt thành công Thiết bị #${shortCode} (${sensorCode})!`,
    };
  },

  // Unlimited measurement recording with dual-foot (Left + Right) support and Symmetry %
  recordUnlimitedScan: ({
    customerId,
    customerName = 'Khách hàng',
    selectedSensor,
    sessionId,
    scanMode = 'both', // 'both' | 'left' | 'right'
    weightKg = 70,
  }) => {
    const tickets = verificationStore.getTickets();
    const sensorCode = selectedSensor?.sensorCode || 'SN-INS-2026-8801';
    const weightScale = Math.max(0.75, Math.min(1.3, (Number(weightKg) || 70) / 70));

    const rightPressures = {
      p0: Math.round((245 + Math.random() * 42) * weightScale),
      p1: Math.round((215 + Math.random() * 34) * weightScale),
      p2: Math.round((190 + Math.random() * 30) * weightScale),
      p3: Math.round((152 + Math.random() * 24) * weightScale),
      p4: Math.round((76 + Math.random() * 28) * weightScale),
      p5: Math.round((64 + Math.random() * 18) * weightScale),
    };

    // Slight realistic biomechanical left/right asymmetry (2% - 8%)
    const asymFactor = 0.93 + Math.random() * 0.13;
    const leftPressures = {
      p0: Math.round(rightPressures.p0 * asymFactor),
      p1: Math.round(rightPressures.p1 * (0.94 + Math.random() * 0.12)),
      p2: Math.round(rightPressures.p2 * (0.94 + Math.random() * 0.12)),
      p3: Math.round(rightPressures.p3 * (0.95 + Math.random() * 0.1)),
      p4: Math.round(rightPressures.p4 * (0.92 + Math.random() * 0.16)),
      p5: Math.round(rightPressures.p5 * (0.93 + Math.random() * 0.14)),
    };

    const primaryPressures = scanMode === 'left' ? leftPressures : rightPressures;
    const leftArchIndex = computeArchIndex(leftPressures);
    const rightArchIndex = computeArchIndex(rightPressures);
    const archIndex =
      scanMode === 'both'
        ? Number(((leftArchIndex + rightArchIndex) / 2).toFixed(2))
        : scanMode === 'left'
        ? leftArchIndex
        : rightArchIndex;
    const symmetryPct = scanMode === 'both' ? computeSymmetryPct(leftPressures, rightPressures) : null;

    const peakKpa =
      scanMode === 'both'
        ? Math.max(...Object.values(leftPressures), ...Object.values(rightPressures))
        : Math.max(...Object.values(primaryPressures));

    const resultSummary = {
      scanMode,
      archIndex,
      leftArchIndex,
      rightArchIndex,
      symmetryPct,
      archType: classifyArch(archIndex),
      archSupportMm: archIndex > 0.26 ? 18.5 : archIndex < 0.21 ? 14.0 : 16.0,
      tpuHardness:
        archIndex > 0.26
          ? weightKg >= 75
            ? 'TPU Shore 94A'
            : 'TPU Shore 92A'
          : 'TPU Shore 88A',
      heelCup: peakKpa >= 270 ? 'PORON® 5mm' : 'PORON® 4mm',
      peakKpa,
      steps: Math.round(44 + Math.random() * 24),
      pressures: primaryPressures,
      leftPressures,
      rightPressures,
    };

    const code = generateSecureTicketCode();
    const record = {
      id: `SCAN-${Date.now().toString().slice(-6)}`,
      code,
      codeHash: computeCodeDigest(code),
      sensorCode,
      customerId: customerId || 'CUST-8801',
      customerName,
      status: 'CONSUMED',
      sessionId: sessionId || `SESS-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      consumedAt: new Date().toISOString(),
      resultSummary,
    };

    const updated = [record, ...tickets];
    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    return {
      valid: true,
      consumedTicket: record,
      totalScans: updated.filter((t) => t.customerId === customerId && t.status === 'CONSUMED').length,
    };
  },

  // Local fallback persistence for customer self-updated biometric profile
  getBiometricProfileOverride: (customerId) => {
    if (!customerId) return null;
    try {
      const raw = localStorage.getItem(BIOMETRIC_PROFILE_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw);
      return map[customerId] || null;
    } catch {
      return null;
    }
  },

  saveBiometricProfileOverride: (customerId, patch) => {
    if (!customerId || !patch) return null;
    try {
      const raw = localStorage.getItem(BIOMETRIC_PROFILE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[customerId] = {
        ...(map[customerId] || {}),
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(BIOMETRIC_PROFILE_KEY, JSON.stringify(map));
      return map[customerId];
    } catch {
      return patch;
    }
  },
};
