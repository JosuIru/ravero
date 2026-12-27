/**
 * AUTO-MIGRATED: refreshAutoComposerDebugPanel (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoComposerDebugPanel() {
    if (autoComposerDebugRenderRafId) return;
    autoComposerDebugRenderRafId = requestAnimationFrame(() => {
      autoComposerDebugRenderRafId = 0;
      if (!autoComposerDebugBodyEl) autoComposerDebugBodyEl = document.getElementById("autoComposerDebugBody");
      if (!autoComposerDebugToggleEl) autoComposerDebugToggleEl = document.getElementById("autoComposerDebugToggleBtn");
      if (!autoComposerDebugFilterEl) autoComposerDebugFilterEl = document.getElementById("autoComposerDebugFilter");
      const body = autoComposerDebugBodyEl;
      const toggle = autoComposerDebugToggleEl;
      const filter = autoComposerDebugFilterEl;
      if (!body) return;
      if (!isPanelUiSurfaceVisible("autodj", body)) return;
      if (toggle) {
        toggle.textContent = state.autoComposerDebugEnabled ? tUi("debugOn") : tUi("debugOff");
        toggle.classList.toggle("active", state.autoComposerDebugEnabled);
      }
      const selectedFilter = String(state.autoComposerDebugFilter || "all");
      if (filter) filter.value = selectedFilter;
  
      const log = Array.isArray(state.autoComposerDebugLog) ? state.autoComposerDebugLog : [];
      const first = log[0]?.line || "";
      const last = log[log.length - 1]?.line || "";
      const signature = `${state.autoComposerDebugEnabled ? 1 : 0}|${selectedFilter}|${log.length}|${first}|${last}`;
      if (signature === autoComposerDebugLastSignature) return;
      autoComposerDebugLastSignature = signature;
  
      if (!state.autoComposerDebugEnabled) {
        body.textContent = tUi("debugOffMsg");
        return;
      }
      const rows = log
        .filter((entry) => selectedFilter === "all" || String(entry?.type || "all") === selectedFilter)
        .map((entry) => String(entry?.line || ""));
      if (!rows.length) {
        body.textContent = tUi("debugNoEvents");
        return;
      }
      body.textContent = rows.join("\n");
    });
  }

  window.refreshAutoComposerDebugPanel = refreshAutoComposerDebugPanel;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoComposerDebugPanel cargado');
})();
