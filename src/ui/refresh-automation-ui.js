/**
 * AUTO-MIGRATED: refreshAutomationUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshAutomationUi() {
    const writeBtn = document.getElementById("automationWriteBtn");
    const readBtn = document.getElementById("automationReadBtn");
    const select = document.getElementById("automationParamSelect");
    const curveSelect = document.getElementById("automationCurveSelect");
    const writeModeSelect = document.getElementById("automationWriteMode");
    const trimInput = document.getElementById("automationTrim");
    const status = document.getElementById("automationStatus");
    const writeMode = ensureAutomationWriteMode();
    const selectedTrim = getAutomationTrim(state.automation.selectedParam);
    if (writeBtn) {
      writeBtn.textContent = state.automation.writeEnabled ? "Escritura activa" : "Escritura inactiva";
      writeBtn.classList.toggle("active", state.automation.writeEnabled);
    }
    if (readBtn) {
      readBtn.textContent = state.automation.readEnabled ? "Lectura activa" : "Lectura inactiva";
      readBtn.classList.toggle("active", state.automation.readEnabled);
    }
    if (select) select.value = state.automation.selectedParam;
    if (curveSelect) curveSelect.value = ensureAutomationMode(state.automation.selectedParam);
    if (writeModeSelect) writeModeSelect.value = writeMode;
    if (trimInput) trimInput.value = String(selectedTrim);
    if (status) {
      const lane = ensureAutomationLane(state.automation.selectedParam);
      const points = lane.filter((v) => v != null).length;
      const activeLanes = AUTOMATION_PARAMS
        .map((param) => ensureAutomationLane(param.key))
        .filter((values) => values.some((v) => v != null)).length;
      const latchCount = automationWriteLatchedParams.size;
      status.textContent = `Lane: ${AUTOMATION_PARAMS.find((p) => p.key === state.automation.selectedParam)?.label || state.automation.selectedParam} · curva ${ensureAutomationMode(state.automation.selectedParam)} · write ${writeMode} · trim ${selectedTrim >= 0 ? "+" : ""}${selectedTrim.toFixed(2)} · puntos ${points}/${STEPS} · lanes ${activeLanes} · latch ${latchCount}`;
    }
    refreshAutomationLaneGrid();
    refreshAutomationOverview();
  }

  window.refreshAutomationUi = refreshAutomationUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshAutomationUi cargado');
})();
