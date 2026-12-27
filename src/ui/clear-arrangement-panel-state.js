/**
 * AUTO-MIGRATED: clearArrangementPanelState (Fase 3)
 */
(function() {
  'use strict';

  function clearArrangementPanelState() {
    if (!arrangementState) return;
    const length = Math.max(ARRANGEMENT_MIN_BARS, Number(arrangementState.length) || ARRANGEMENT_MIN_BARS);
    arrangementReplaceClips([], { invalidateSynthCache: true });
    arrangementState.length = length;
    arrangementState.loopStart = 0;
    arrangementState.loopEnd = Math.max(2, length);
    arrangementState.currentBar = 0;
    setArrangementLength(length);
    setArrangementLoop(0, arrangementState.loopEnd, true);
  
    // Limpiar también los patrones para evitar que suenen sin clips
    resetAllPatternsToDefault();
  
    updateArrangementUI();
    requestStepGridVisualRefresh();
    hideWorkspaceWelcomePanel();
    if (typeof saveArrangementToStorage === "function") saveArrangementToStorage();
    if (typeof refreshArrangementButton === "function") refreshArrangementButton();
    if (typeof updateArrangementLabel === "function") {
      updateArrangementLabel(getArrangementForStep(state.playbackStepCounter)?.name || "Loop");
    }
  }

  window.clearArrangementPanelState = clearArrangementPanelState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] clearArrangementPanelState cargado');
})();
