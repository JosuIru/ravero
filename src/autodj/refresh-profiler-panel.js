/**
 * AUTO-MIGRATED: refreshAutoDjProfilerPanel (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoDjProfilerPanel() {
    if (autoDjProfilerRenderRafId) return;
    autoDjProfilerRenderRafId = requestAnimationFrame(() => {
      autoDjProfilerRenderRafId = 0;
      if (!autoDjProfilerBodyEl) autoDjProfilerBodyEl = document.getElementById("autoDjProfilerBody");
      if (!autoDjProfilerSummaryEl) autoDjProfilerSummaryEl = document.getElementById("autoDjProfilerSummary");
      if (!autoDjProfilerBodyEl || !autoDjProfilerSummaryEl) return;
      if (!isPanelUiSurfaceVisible("autodj", autoDjProfilerBodyEl)) return;
      const profiler = getAutoDjProfilerSnapshot();
      const summary = `Profiler: ${profiler.cycles} ciclos · total ${profiler.total.lastMs.toFixed(2)}ms · ema ${profiler.total.emaMs.toFixed(2)}ms`;
      const body = Object.entries(profiler.sections)
        .map(([key, bucket]) => `${key.padEnd(11)} last ${bucket.lastMs.toFixed(2)}ms | ema ${bucket.emaMs.toFixed(2)}ms | max ${bucket.maxMs.toFixed(2)}ms`)
        .join("\n");
      const signature = `${summary}|${body}`;
      if (signature === autoDjProfilerLastSignature) return;
      autoDjProfilerLastSignature = signature;
      autoDjProfilerSummaryEl.textContent = summary;
      autoDjProfilerBodyEl.textContent = body || "Sin datos todavia.";
    });
  }

  window.refreshAutoDjProfilerPanel = refreshAutoDjProfilerPanel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoDjProfilerPanel cargado');
})();
