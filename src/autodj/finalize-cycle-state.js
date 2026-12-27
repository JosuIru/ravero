/**
 * AUTO-MIGRATED: finalizeAutoDjCycleState (Fase 3)
 */
(function() {
  'use strict';

  function finalizeAutoDjCycleState(options = {}) {
    const {
      state,
      isPhraseBoundary,
      themeRecallActive,
      repriseActive,
      sectionKey,
      startupWarmupActive,
      mobileRecoveryMode,
      autoComposerStartupCyclesLeft,
      actions,
      refreshAutoComposerStatus,
      debugActive,
      debugEvents,
    } = options;
  
    if (isPhraseBoundary && state.autoComposerTransitionFillBarsLeft > 0) {
      state.autoComposerTransitionFillBarsLeft = Math.max(0, state.autoComposerTransitionFillBarsLeft - 1);
      state.autoComposerTransitionFillStage = Math.min(1, state.autoComposerTransitionFillStage + 1);
    }
    if (isPhraseBoundary && state.autoComposerBassTurnaroundBarsLeft > 0) {
      state.autoComposerBassTurnaroundBarsLeft = Math.max(0, state.autoComposerBassTurnaroundBarsLeft - 1);
    }
    if (isPhraseBoundary && themeRecallActive) {
      state.autoComposerThemeRecallCyclesLeft = Math.max(0, (Number(state.autoComposerThemeRecallCyclesLeft) || 0) - 1);
      if (state.autoComposerThemeRecallCyclesLeft <= 0) {
        state.autoComposerThemeRecallArmed = false;
        state.autoComposerThemeRecallFamily = "";
      }
    }
    if (isPhraseBoundary && repriseActive) {
      state.autoComposerRepriseCyclesLeft = Math.max(0, (Number(state.autoComposerRepriseCyclesLeft) || 0) - 1);
      if (state.autoComposerRepriseCyclesLeft <= 0) {
        state.autoComposerRepriseArmed = false;
        state.autoComposerRepriseFamily = "";
        state.autoComposerRepriseTranspose = 0;
      }
    }
    state.autoComposerLastSectionKey = sectionKey;
  
    if (window.AutoDjCycleReporter && typeof window.AutoDjCycleReporter.finalizeCycleReporting === "function") {
      window.AutoDjCycleReporter.finalizeCycleReporting({
        isMobileDevice: IS_MOBILE_DEVICE,
        state,
        mobileRecoveryMode,
        startupWarmupActive,
        autoComposerStartupCyclesLeft,
        actions,
        refreshAutoComposerStatus,
        debugActive,
        debugEvents,
        pushAutoComposerDebugEntry,
      });
    }
  }

  window.finalizeAutoDjCycleState = finalizeAutoDjCycleState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] finalizeAutoDjCycleState cargado');
})();
