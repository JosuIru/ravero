/**
 * AUTO-MIGRATED: setAutoComposerTempoLockBpm (Fase 3)
 */
(function() {
  'use strict';

  function setAutoComposerTempoLockBpm(nextBpm, applyNow = false) {
    state.autoComposerTempoLockBpm = clamp(Number(nextBpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
    refreshAutoComposerTempoLockReadout();
    if (!state.autoComposerTempoLockEnabled) return;
    if (!state.playing) {
      state.autoComposerTempoRampActive = false;
      state.bpm = state.autoComposerTempoLockBpm;
      syncTempoUiAndTransport(true);
      return;
    }
    if (applyNow) {
      const currentBpm = clamp(Number(state.bpm) || 120, (window.rangoTempoDelGenero?.suelo?.() || 60), (window.rangoTempoDelGenero?.techo?.() || 200));
      const barSec = (60 / currentBpm) * 4;
      beginAutoComposerTempoRamp(state.autoComposerTempoLockBpm, Math.max(0.4, barSec));
      syncTempoUiAndTransport(false);
    }
  }

  window.setAutoComposerTempoLockBpm = setAutoComposerTempoLockBpm;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerTempoLockBpm cargado');
})();
