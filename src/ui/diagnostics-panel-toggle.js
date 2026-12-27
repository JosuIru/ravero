// Toggle de los paneles de diagnóstico (Debug) del workspace, migrado del monolito
// (lote 79). Mismo patrón repetido por dominio: set*Expanded actualiza el flag,
// refresca la UI y persiste el estado del workspace. Escriben lets/element-caches
// globales que siguen en app.js (autoDjDiagnosticsExpanded, liveControlDiagnostics*,
// instrumentDiagnostics*); la escritura cruzada funciona por el entorno léxico global
// compartido. Deps en src/: refreshAutoDjDiagnosticsUi, saveWorkspaceUiState.
(function () {
  "use strict";

  // --- Auto DJ (su refresh* ya vive en src/autodj/refresh-diagnostics-ui.js) ---
  function setAutoDjDiagnosticsExpanded(expanded, options = {}) {
    const { save = true } = options;
    autoDjDiagnosticsExpanded = Boolean(expanded);
    refreshAutoDjDiagnosticsUi();
    if (save) saveWorkspaceUiState();
  }

  // --- Live Control ---
  function refreshLiveControlDiagnosticsUi() {
    if (!liveControlDiagnosticsEl) liveControlDiagnosticsEl = document.getElementById("liveControlDiagnostics");
    if (!liveControlDiagToggleBtnEl) liveControlDiagToggleBtnEl = document.getElementById("toggleLiveControlDiagBtn");
    const panel = document.querySelector('.workspace-panel[data-panel="livecontrol"]');
    const expanded = Boolean(liveControlDiagnosticsExpanded);
    if (liveControlDiagnosticsEl) liveControlDiagnosticsEl.hidden = !expanded;
    if (panel) panel.classList.toggle("diag-collapsed", !expanded);
    if (liveControlDiagToggleBtnEl) {
      liveControlDiagToggleBtnEl.textContent = expanded ? "Debug visible" : "Debug oculto";
      liveControlDiagToggleBtnEl.classList.toggle("active", expanded);
      liveControlDiagToggleBtnEl.setAttribute("aria-pressed", expanded ? "true" : "false");
    }
  }

  function setLiveControlDiagnosticsExpanded(expanded, options = {}) {
    const { save = true } = options;
    liveControlDiagnosticsExpanded = Boolean(expanded);
    refreshLiveControlDiagnosticsUi();
    if (save) saveWorkspaceUiState();
  }

  // --- Instrument ---
  function refreshInstrumentDiagnosticsUi() {
    if (!instrumentDiagnosticsEl) instrumentDiagnosticsEl = document.getElementById("instrumentDiagnostics");
    if (!instrumentDiagToggleBtnEl) instrumentDiagToggleBtnEl = document.getElementById("toggleInstrumentDiagBtn");
    const panel = document.querySelector('.workspace-panel[data-panel="instrument"]');
    const expanded = Boolean(instrumentDiagnosticsExpanded);
    if (instrumentDiagnosticsEl) instrumentDiagnosticsEl.hidden = !expanded;
    if (panel) panel.classList.toggle("diag-collapsed", !expanded);
    if (instrumentDiagToggleBtnEl) {
      instrumentDiagToggleBtnEl.textContent = expanded ? "Debug visible" : "Debug oculto";
      instrumentDiagToggleBtnEl.classList.toggle("active", expanded);
      instrumentDiagToggleBtnEl.setAttribute("aria-pressed", expanded ? "true" : "false");
    }
  }

  function setInstrumentDiagnosticsExpanded(expanded, options = {}) {
    const { save = true } = options;
    instrumentDiagnosticsExpanded = Boolean(expanded);
    refreshInstrumentDiagnosticsUi();
    if (save) saveWorkspaceUiState();
  }

  window.setAutoDjDiagnosticsExpanded = setAutoDjDiagnosticsExpanded;
  window.refreshLiveControlDiagnosticsUi = refreshLiveControlDiagnosticsUi;
  window.setLiveControlDiagnosticsExpanded = setLiveControlDiagnosticsExpanded;
  window.refreshInstrumentDiagnosticsUi = refreshInstrumentDiagnosticsUi;
  window.setInstrumentDiagnosticsExpanded = setInstrumentDiagnosticsExpanded;
})();
