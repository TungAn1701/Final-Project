// Shared Verification Store for Sensor Devices & One-Time Measurement Codes (Pay-Per-Measurement Model)
// Persists in localStorage so Admin code generation and Customer one-time redemption stay synchronized.

const SENSORS_STORAGE_KEY = 'smart_insole_sensors_v1';
const TICKETS_STORAGE_KEY = 'smart_insole_tickets_v1';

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
    deviceMac: 'E4:65:B8:1A:2B:3C',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    shoeSizeEu: 42.0,
    firmware: 'v2.4.1-FSR50Hz',
    status: 'ACTIVE',
    activatedAt: '2026-10-24T08:30:00',
  },
  {
    id: 'SENS-02',
    sensorCode: 'SN-INS-2026-8802',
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
      archIndex: 0.28,
      archType: 'Bàn chân bẹt độ II (Flatfoot)',
      archSupportMm: 18.5,
      tpuHardness: 'TPU Shore 92A',
      heelCup: 'PORON® 4mm',
      peakKpa: 280,
      steps: 42,
      pressures: { p0: 280, p1: 240, p2: 210, p3: 160, p4: 98, p5: 72 },
    },
  },
  {
    id: 'TCK-2026-002',
    code: 'MEAS-3K8P-5M2W-9R4T',
    codeHash: computeCodeDigest('MEAS-3K8P-5M2W-9R4T'),
    sensorCode: 'SN-INS-2026-8801',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'CONSUMED',
    sessionId: 'SESS-2026-002',
    createdAt: '2026-10-27T20:00:00',
    consumedAt: '2026-10-28T14:40:00',
    resultSummary: {
      archIndex: 0.23,
      archType: 'Vòm Cân Bằng (Đã hiệu chuẩn)',
      archSupportMm: 18.0,
      tpuHardness: 'TPU Shore 90A',
      heelCup: 'PORON® 4mm',
      peakKpa: 245,
      steps: 65,
      pressures: { p0: 245, p1: 225, p2: 195, p3: 165, p4: 74, p5: 68 },
    },
  },
  {
    id: 'TCK-2026-003',
    code: 'MEAS-8H2N-4V7Q-6X9B',
    codeHash: computeCodeDigest('MEAS-8H2N-4V7Q-6X9B'),
    sensorCode: 'SN-INS-2026-8801',
    customerId: 'CUST-8801',
    customerName: 'Lê Hoàng Nam',
    status: 'ISSUED',
    sessionId: null,
    createdAt: '2026-11-10T09:00:00',
    consumedAt: null,
    resultSummary: null,
  },
  {
    id: 'TCK-2026-004',
    code: 'MEAS-5G7J-1D9S-4P6M',
    codeHash: computeCodeDigest('MEAS-5G7J-1D9S-4P6M'),
    sensorCode: 'SN-INS-2026-8802',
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
      return JSON.parse(raw);
    } catch {
      return INITIAL_SENSORS;
    }
  },

  getSensorByCustomerId: (customerId) => {
    const sensors = verificationStore.getSensors();
    return sensors.find((s) => s.customerId === customerId) || sensors[0];
  },

  upsertSensorForCustomer: (customer, customSensorCode, customMac) => {
    const sensors = verificationStore.getSensors();
    const existingIdx = sensors.findIndex((s) => s.customerId === customer.id);
    const sensorRecord = {
      id: existingIdx >= 0 ? sensors[existingIdx].id : `SENS-${Date.now().toString().slice(-4)}`,
      sensorCode:
        customSensorCode ||
        (existingIdx >= 0 ? sensors[existingIdx].sensorCode : generateSensorSerial()),
      deviceMac:
        customMac ||
        (existingIdx >= 0 ? sensors[existingIdx].deviceMac : 'E4:65:B8:3F:9A:1C'),
      customerId: customer.id,
      customerName: customer.fullName,
      shoeSizeEu: customer.shoeSizeEu || 41.0,
      firmware: 'v2.4.1-FSR50Hz',
      status: 'ACTIVE',
      activatedAt:
        existingIdx >= 0 ? sensors[existingIdx].activatedAt : new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      sensors[existingIdx] = sensorRecord;
    } else {
      sensors.unshift(sensorRecord);
    }
    try {
      localStorage.setItem(SENSORS_STORAGE_KEY, JSON.stringify(sensors));
    } catch {
      // ignore storage errors
    }
    return sensorRecord;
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

  issueTicket: ({ customerId, customerName, sensorCode, quantity = 1 }) => {
    const tickets = verificationStore.getTickets();
    const createdList = [];
    const count = Math.max(1, Math.min(10, Number(quantity) || 1));

    for (let i = 0; i < count; i += 1) {
      const code = generateSecureTicketCode();
      const newTicket = {
        id: `TCK-${Date.now().toString().slice(-5)}-${i + 1}`,
        code,
        codeHash: computeCodeDigest(code),
        sensorCode: (sensorCode || 'SN-INS-2026-8801').trim().toUpperCase(),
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

  // Step 1 of 2-Phase Commit: Verify Sensor Code + One-Time Measurement Code
  verifyAndReserveTicket: (inputSensorCode, inputTicketCode) => {
    const cleanSensor = (inputSensorCode || '').trim().toUpperCase();
    const cleanTicket = (inputTicketCode || '').trim().toUpperCase();

    if (!cleanSensor) {
      return {
        valid: false,
        errorCode: 'MISSING_SENSOR',
        message: 'Vui lòng nhập Mã Cảm Biến (VD: SN-INS-2026-8801).',
      };
    }

    if (!cleanTicket) {
      return {
        valid: false,
        errorCode: 'MISSING_TICKET',
        message: 'Vui lòng nhập Mã Lượt Đo 1 Lần (VD: MEAS-8H2N-4V7Q-6X9B).',
      };
    }

    const sensors = verificationStore.getSensors();
    const matchedSensor = sensors.find((s) => s.sensorCode.toUpperCase() === cleanSensor);
    if (!matchedSensor) {
      return {
        valid: false,
        errorCode: 'INVALID_SENSOR',
        message: `Mã cảm biến "${cleanSensor}" không tồn tại trong hệ thống chính hãng.`,
      };
    }

    if (matchedSensor.status !== 'ACTIVE') {
      return {
        valid: false,
        errorCode: 'LOCKED_SENSOR',
        message: `Cảm biến "${cleanSensor}" hiện đang bị khóa hoặc tạm ngưng.`,
      };
    }

    const tickets = verificationStore.getTickets();
    const ticketIdx = tickets.findIndex((t) => t.code.toUpperCase() === cleanTicket);
    if (ticketIdx < 0) {
      return {
        valid: false,
        errorCode: 'INVALID_TICKET',
        message: 'Mã lượt đo không chính xác hoặc không tồn tại. Vui lòng kiểm tra lại.',
      };
    }

    const ticket = tickets[ticketIdx];

    // Strict Hardware Binding Check
    if (ticket.sensorCode && ticket.sensorCode.toUpperCase() !== cleanSensor) {
      return {
        valid: false,
        errorCode: 'SENSOR_MISMATCH',
        message: `Mã đo này được cấp riêng cho cảm biến ${ticket.sensorCode}, không thể dùng trên cảm biến ${cleanSensor}.`,
      };
    }

    if (ticket.status === 'CONSUMED') {
      return {
        valid: false,
        errorCode: 'ALREADY_CONSUMED',
        alreadyConsumed: true,
        ticket,
        message: `Mã "${cleanTicket}" đã được sử dụng (1/1 lượt) vào lúc ${new Date(
          ticket.consumedAt
        ).toLocaleString('vi-VN')}. Bạn có thể xem lại kết quả bên dưới hoặc nhập mã mới để đo tiếp.`,
      };
    }

    return {
      valid: true,
      sensor: matchedSensor,
      ticket,
    };
  },

  // Step 2 of 2-Phase Commit: Finalize measurement & permanently consume the 1-time code
  consumeTicketWithResult: (ticketCode, sessionId, customResult = null) => {
    const cleanTicket = (ticketCode || '').trim().toUpperCase();
    const tickets = verificationStore.getTickets();
    const idx = tickets.findIndex((t) => t.code.toUpperCase() === cleanTicket);
    if (idx < 0) return null;

    const defaultPressures = {
      p0: Math.round(250 + Math.random() * 35),
      p1: Math.round(220 + Math.random() * 30),
      p2: Math.round(195 + Math.random() * 25),
      p3: Math.round(155 + Math.random() * 20),
      p4: Math.round(82 + Math.random() * 22),
      p5: Math.round(65 + Math.random() * 15),
    };
    const total = Object.values(defaultPressures).reduce((a, b) => a + b, 0);
    const ai = Number(((defaultPressures.p4 + defaultPressures.p5) / total).toFixed(2));

    const resultSummary = customResult || {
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
      steps: Math.round(48 + Math.random() * 20),
      pressures: defaultPressures,
    };

    tickets[idx] = {
      ...tickets[idx],
      status: 'CONSUMED',
      sessionId: sessionId || `SESS-${Date.now().toString().slice(-6)}`,
      consumedAt: new Date().toISOString(),
      resultSummary,
    };

    try {
      localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }
    return tickets[idx];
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
};
