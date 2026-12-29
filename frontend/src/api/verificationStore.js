// Shared Verification Store for Sensor Devices & Measurement Sessions
// Persists in localStorage so Admin management, QR payment checkout, and Customer 1-click scan stay synchronized.

const SENSORS_STORAGE_KEY = 'smart_insole_sensors_v2';
const BIOMETRIC_PROFILE_KEY = 'smart_insole_biometric_profiles_v1';

const SIZE_TO_EU = {
  S: 37.5,
  M: 42.0,
  L: 44.0,
};

export const getSensorShortCode = (sensorCode) => {
  const clean = (sensorCode || '').trim().toUpperCase();
  if (!clean) return '0000';
  const parts = clean.split('-');
  const lastSegment = parts[parts.length - 1] || clean;
  return lastSegment.slice(-4);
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
