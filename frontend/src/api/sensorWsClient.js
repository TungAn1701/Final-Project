/**
 * Real-time 50Hz WebSocket client for /ws/sensor-stream (via API Gateway -> ingestion-service).
 * Streams 6-channel FSRSampleDto frames authenticated by JWT and receives step_segmented acknowledgments.
 */
export function streamSimulatedFootstepViaWebSocket({
  sessionId,
  footSide = 'right',
  token,
  peakPressures = { p0: 280, p1: 240, p2: 210, p3: 160, p4: 98, p5: 72 },
  timeoutMs = 2500,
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
      // Stream 20 stance samples (50Hz => dt=20ms) + 3 swing samples (<5 kPa) to trigger debounce segmentation
      const baseTs = Date.now();
      const stanceSamples = 20;
      for (let i = 0; i < stanceSamples; i++) {
        const phase = Math.sin(((i + 1) / (stanceSamples + 1)) * Math.PI);
        const frame = {
          timestampMs: baseTs + i * 20,
          p0: Math.round(peakPressures.p0 * phase * 10) / 10,
          p1: Math.round(peakPressures.p1 * phase * 10) / 10,
          p2: Math.round(peakPressures.p2 * phase * 10) / 10,
          p3: Math.round(peakPressures.p3 * phase * 10) / 10,
          p4: Math.round(peakPressures.p4 * phase * 10) / 10,
          p5: Math.round(peakPressures.p5 * phase * 10) / 10,
        };
        ws.send(JSON.stringify(frame));
      }
      for (let j = 0; j < 3; j++) {
        ws.send(
          JSON.stringify({
            timestampMs: baseTs + (stanceSamples + j) * 20,
            p0: 0,
            p1: 0,
            p2: 0,
            p3: 0,
            p4: 0,
            p5: 0,
          })
        );
      }
      setTimeout(() => {
        clearTimeout(guardTimer);
        finish(true);
      }, 350);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.event === 'step_segmented') {
          segmentedSteps += 1;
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
