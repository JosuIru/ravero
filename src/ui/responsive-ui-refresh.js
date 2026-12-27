// Refresco diferido de la UI compacta al redimensionar, migrado del monolito app.js
// (lote 101). El estado (timer + rAF pendientes) es exclusivo de este par, así que vive
// aquí dentro. scheduleResponsiveUiRefresh hace debounce (120ms) y runResponsiveUiRefresh
// coalesce en un rAF. Deps globales: TimerRegistry y refreshInstrumentCompactStatusLine.
(function () {
  "use strict";

  let responsiveUiRefreshTimerId = null; // ID del TimerRegistry
  let responsiveUiRefreshRaf = 0;

  // Ejecuta el refresco real coalescido en un único requestAnimationFrame.
  function runResponsiveUiRefresh() {
    responsiveUiRefreshTimerId = null;
    if (responsiveUiRefreshRaf) return;
    responsiveUiRefreshRaf = requestAnimationFrame(() => {
      responsiveUiRefreshRaf = 0;
      refreshInstrumentCompactStatusLine();
    });
  }

  // Agenda el refresco con debounce de 120ms (cancela el pendiente previo).
  function scheduleResponsiveUiRefresh() {
    if (responsiveUiRefreshTimerId) TimerRegistry.clear(responsiveUiRefreshTimerId);
    responsiveUiRefreshTimerId = TimerRegistry.setTimeout(runResponsiveUiRefresh, 120, "ui");
  }

  window.runResponsiveUiRefresh = runResponsiveUiRefresh;
  window.scheduleResponsiveUiRefresh = scheduleResponsiveUiRefresh;
})();
