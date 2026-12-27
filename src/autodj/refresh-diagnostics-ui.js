/**
 * AUTO-MIGRATED: refreshAutoDjDiagnosticsUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutoDjDiagnosticsUi() {
    if (!autoDjDiagnosticsEl) autoDjDiagnosticsEl = document.getElementById("autoDjDiagnostics");
    if (!autoDjDiagToggleBtnEl) autoDjDiagToggleBtnEl = document.getElementById("toggleAutoDjDiagBtn");
    const panel = document.querySelector('.workspace-panel[data-panel="autodj"]');
    const expanded = Boolean(autoDjDiagnosticsExpanded);
    if (autoDjDiagnosticsEl) autoDjDiagnosticsEl.hidden = !expanded;
    if (panel) panel.classList.toggle("diag-collapsed", !expanded);
    if (autoDjDiagToggleBtnEl) {
      autoDjDiagToggleBtnEl.textContent = expanded ? "Debug visible" : "Debug oculto";
      autoDjDiagToggleBtnEl.classList.toggle("active", expanded);
      autoDjDiagToggleBtnEl.setAttribute("aria-pressed", expanded ? "true" : "false");
    }
    if (expanded) {
      refreshAutoComposerDebugPanel();
      refreshAutoDjProfilerPanel();
    }
  }

  window.refreshAutoDjDiagnosticsUi = refreshAutoDjDiagnosticsUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutoDjDiagnosticsUi cargado');
})();
