import { sessionApi } from './sessionApi';

/**
 * Scan results as the pages show them, built only from what the server has stored.
 * A value the server does not have stays null; nothing is estimated in the browser.
 */
const PENDING_LABELS = {
  PROCESSING: 'Đang phân tích',
  SKIPPED_LEFT: 'Chân trái: chưa có kết quả AI',
  NO_VALID_STEPS: 'Không có bước chân hợp lệ',
  FAILED: 'AI chưa phân tích được',
};

const CHANNELS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];

// Average of the peak pressures the server stored for each step
const averagePeaks = (footsteps) => {
  if (!footsteps?.length) return null;
  return Object.fromEntries(
    CHANNELS.map((p) => {
      const key = `peakPressure${p.toUpperCase()}`;
      const sum = footsteps.reduce((acc, step) => acc + (Number(step[key]) || 0), 0);
      return [p, Number((sum / footsteps.length).toFixed(1))];
    })
  );
};

// The server sends UTC times without a zone, which browsers would read as local time
const asUtc = (time) => (time && !/(Z|[+-]\d{2}:?\d{2})$/.test(time) ? `${time}Z` : time);

/** footsteps is null until they were loaded for this session. */
export const toScanRecord = (session, footsteps = null, customerName = '') => {
  const cad = session.cadInsoleSpec || null;
  const analyzed = session.analysisStatus === 'ANALYZED';
  const left =
    session.analysisStatus === 'SKIPPED_LEFT' ||
    (footsteps?.length > 0 && footsteps.every((step) => step.footSide === 'left'));
  const pressures = averagePeaks(footsteps);
  const deviceInNotes = /Thiết bị #([A-Za-z0-9-]+)/.exec(session.notes || '')?.[1];

  return {
    id: session.id,
    sessionId: session.id,
    session,
    footsteps,
    customerId: session.customerId,
    customerName: customerName || session.customerId,
    deviceName: deviceInNotes ? `Thiết bị #${deviceInNotes}` : session.deviceMac || 'Không rõ thiết bị',
    simulated: session.dataSource === 'SIMULATED',
    measuredAt: asUtc(session.endTime || session.startTime || session.createdAt),
    resultSummary: {
      analyzed,
      footSide: left ? 'left' : 'right',
      archIndex:
        analyzed && session.archIndexPredicted != null
          ? Number(Number(session.archIndexPredicted).toFixed(3))
          : null,
      archType: analyzed
        ? session.archLabel
        : PENDING_LABELS[session.analysisStatus] ||
          (session.stepCount > 0 ? 'Chưa có kết quả AI' : 'Chưa ghi được bước chân nào'),
      archSupportMm: cad?.archHeightMm ?? null,
      tpuHardness: cad?.shoreArchA != null ? `Shore ${cad.shoreArchA}A (Vòm)` : null,
      heelCup: cad?.heelCupDepthMm != null ? `Chén gót ${cad.heelCupDepthMm} mm` : null,
      cadInsoleSpec: cad,
      steps: session.stepCount || 0,
      pressures,
      peakKpa: pressures ? Math.max(...Object.values(pressures)) : null,
    },
  };
};

export const scanHistory = {
  /** Newest first. Throws when the server cannot be reached, so pages can say so. */
  listForCustomer: async (customerId, customerName) => {
    const sessions = await sessionApi.getCustomerSessions(customerId);
    return sessions.map((session) => toScanRecord(session, null, customerName));
  },

  /** The same record with its footsteps, loaded on demand when a scan is opened. */
  withFootsteps: async (record) => {
    if (!record || record.footsteps) return record;
    const footsteps = await sessionApi.getFootsteps(record.sessionId);
    return toScanRecord(record.session, footsteps, record.customerName);
  },

  /** Waits until the server has stored and analysed an ended session; null when it takes longer than timeoutMs. */
  waitForResult: async (session, timeoutMs = 30000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const analysis = await sessionApi.getSessionAnalysis(session.id);
      if (analysis.analysisStatus !== 'PROCESSING' && analysis.stepCount > 0) {
        const { footsteps, sessionId: _sessionId, ...result } = analysis;
        return toScanRecord({ ...session, ...result }, footsteps);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return null;
  },
};
