/**
 * AUTO-MIGRATED: buildPerformanceTelemetrySummary (Fase 3)
 */
(function() {
  'use strict';

  function buildPerformanceTelemetrySummary(samples) {
    const list = Array.isArray(samples) ? samples : [];
    if (!list.length) {
      return {
        sampleCount: 0,
        note: "Sin muestras",
      };
    }
    let playingCount = 0;
    let clipOrLoadCount = 0;
    let guardCount = 0;
    let lagAvgSum = 0;
    let fpsSum = 0;
    let peakLagMax = 0;
    let cbMsMax = 0;
    list.forEach((sample) => {
      const lagAvg = Number(sample?.lagAvg) || 0;
      const lagPeak = Number(sample?.lagPeak) || 0;
      const fps = Number(sample?.fps) || 0;
      const cbMs = Number(sample?.cbMs) || 0;
      const audio = String(sample?.audio || "");
      const audioState = audio.split("/")[1] || "";
      const playing = Boolean(sample?.playing);
      if (playing) playingCount += 1;
      if (audioState === "clip" || audioState === "load") clipOrLoadCount += 1;
      if (sample?.audioGuard) guardCount += 1;
      lagAvgSum += lagAvg;
      fpsSum += fps;
      if (lagPeak > peakLagMax) peakLagMax = lagPeak;
      if (cbMs > cbMsMax) cbMsMax = cbMs;
    });
    const n = list.length;
    return {
      sampleCount: n,
      playingPct: Number(((playingCount / n) * 100).toFixed(1)),
      lagAvgMean: Number((lagAvgSum / n).toFixed(2)),
      lagPeakMax: Math.round(peakLagMax),
      fpsMean: Number((fpsSum / n).toFixed(1)),
      callbackMaxMs: Number(cbMsMax.toFixed(2)),
      audioRiskPct: Number(((clipOrLoadCount / n) * 100).toFixed(1)),
      audioGuardPct: Number(((guardCount / n) * 100).toFixed(1)),
    };
  }

  window.buildPerformanceTelemetrySummary = buildPerformanceTelemetrySummary;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildPerformanceTelemetrySummary cargado');
})();
