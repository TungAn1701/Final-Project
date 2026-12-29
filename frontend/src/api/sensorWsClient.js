import { buildRealistic1311Samples } from '../constants/sensorLayout1311';

/**
 * Real-time 50Hz WebSocket client for /ws/sensor-stream (via API Gateway -> ingestion-service).
 * Streams 6-channel Strategy 1-3-1-1 FSRSampleDto frames authenticated by JWT and receives
 * step_segmented acknowledgments. Steps are analysed and stored after the session is completed.
 */
export function streamSimulatedFootstepViaWebSocket({
  sessionId,
  footSide = 'right',
  token,
  peakPressures = { p0: 169, p1: 95, p2: 20, p3: 19, p4: 19, p5: 51 },
  stepCount = 3,
  timeoutMs = 3500,
}) {
  return new Promise((resolve) => {
    if (!token || token.startsWith('offline-jwt-') || typeof WebSocket === 'undefined') {
      resolve({ connected: false, segmentedSteps: 0 });
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/sensor-stream?session_id=${encodeURIComponent(
      sessionId
    )}&foot_side=${encodeURIComponent(footSide)}&token=${encodeURIComponent(token)}`;

    let settled = false;
    let segmentedSteps = 0;
    let ws;

    const finish = (connected) => {
      if (settled) return;
      settled = true;
      try {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
      } catch {
        // Ignore close errors
      }
      resolve({ connected, segmentedSteps });
    };

    const guardTimer = setTimeout(() => finish(segmentedSteps > 0), timeoutMs);

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      clearTimeout(guardTimer);
      finish(false);
      return;
    }

    ws.onopen = () => {
      let ts = Date.now();
      for (let s = 0; s < stepCount; s += 1) {
        // Subtle natural gait variance (±4%) across steps for Subject-level aggregation
        const jitter = 0.96 + Math.random() * 0.08;
        const stepPeaks = {
          p0: (peakPressures.p0 || 168) * jitter,
          p1: (peakPressures.p1 || 95) * jitter,
          p2: (peakPressures.p2 || 19) * jitter,
          p3: (peakPressures.p3 || 16) * jitter,
          p4: (peakPressures.p4 || 17) * jitter,
          p5: (peakPressures.p5 || 45) * jitter,
        };
        const samples = buildRealistic1311Samples(stepPeaks, 32, 50, ts);
        for (const frame of samples) {
          ws.send(JSON.stringify(frame));
        }
        ts += 32 * 20;
        // 4 swing samples (<5 kPa) to cleanly terminate stance phase
        for (let j = 0; j < 4; j += 1) {
          ws.send(
            JSON.stringify({
              timestampMs: ts + j * 20,
              p0: 0,
              p1: 0,
              p2: 0,
              p3: 0,
              p4: 0,
              p5: 0,
            })
          );
        }
        ts += 4 * 20 + 120;
      }

    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.event === 'step_segmented') {
          segmentedSteps += 1;
          // The server confirms a step once it is held safely, so close only after the last one
          if (segmentedSteps === stepCount) {
            clearTimeout(guardTimer);
            finish(true);
          }
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onerror = () => {
      clearTimeout(guardTimer);
      finish(false);
    };
  });
}
