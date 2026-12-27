/**
 * AUTO-MIGRATED: refreshPerformanceLogsPanel (Fase 3)
 */
(function() {
  'use strict';

  function refreshPerformanceLogsPanel(options = {}) {
    if (!performanceLogsPanelEl) return;
    performanceLogsPanelEl.hidden = !performanceLogsPanelOpen;
    if (performanceLogsToggleBtnEl) performanceLogsToggleBtnEl.textContent = performanceLogsPanelOpen ? tUi("perfLogsHide") : tUi("perfLogsShow");
    if (!performanceLogsPanelOpen) {
      performanceLogsLastSignature = "";
      return;
    }
    const force = Boolean(options?.force);
    const nowMs = Date.now();
    if (!force && nowMs - performanceLogsLastRenderAt < 900) return;
    performanceLogsLastRenderAt = nowMs;
    const samples = loadPerformanceTelemetrySamples({ force });
    const last = samples[samples.length - 1] || null;
    const signature = `${samples.length}|${Number(last?.t) || 0}|${Math.round(Number(last?.lagPeak) || 0)}|${Number(performanceTelemetryBuffer.length) || 0}`;
    if (!force && signature === performanceLogsLastSignature) return;
    performanceLogsLastSignature = signature;
    if (!samples.length) {
      performanceLogsPanelEl.textContent = tUi("telemetryNone");
      return;
    }
    const lines = samples.slice(-80).map(formatPerformanceTelemetrySample);
    performanceLogsPanelEl.textContent = lines.join("\n");
    performanceLogsPanelEl.scrollTop = performanceLogsPanelEl.scrollHeight;
  }

  window.refreshPerformanceLogsPanel = refreshPerformanceLogsPanel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshPerformanceLogsPanel cargado');
})();
