/**
 * AUTO-MIGRATED: beginAutoComposerEnergyBuild (Fase 3)
 */
(function() {
  'use strict';

  function beginAutoComposerEnergyBuild(options = {}) {
    const target = clamp(Number(options.target) || 0.9, 0, 1);
    const bars = Math.max(1, Math.min(8, Math.round(Number(options.bars) || AUTO_DJ_ENERGY_BUILD_BARS)));
    const start = clamp(Number(state.autoComposerEnergy) || 0.58, 0, 1);
    if (!state.playing || !state.autoComposerEnabled) {
      setAutoComposerEnergyPreset(target, target >= 0.8 ? "peak" : "groove");
      return;
    }
    if (target <= start + 0.01) {
      refreshAutoComposerStatus(`build cancelado (${Math.round(start * 100)}%)`);
      return;
    }
    state.autoComposerEnergyBuildActive = true;
    state.autoComposerEnergyBuildBarsLeft = bars;
    state.autoComposerEnergyBuildBarsTotal = bars;
    state.autoComposerEnergyBuildStart = start;
    state.autoComposerEnergyBuildTarget = target;
    refreshAutoComposerControls();
    refreshAutoComposerStatus(`build ${bars}b -> ${Math.round(target * 100)}%`);
  }

  window.beginAutoComposerEnergyBuild = beginAutoComposerEnergyBuild;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] beginAutoComposerEnergyBuild cargado');
})();
