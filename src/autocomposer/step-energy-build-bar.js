/**
 * AUTO-MIGRATED: stepAutoComposerEnergyBuildBar (Fase 3)
 */
(function() {
  'use strict';

  function stepAutoComposerEnergyBuildBar() {
    if (!state.autoComposerEnergyBuildActive) return;
    const left = Math.max(0, Number(state.autoComposerEnergyBuildBarsLeft) || 0);
    const total = Math.max(1, Number(state.autoComposerEnergyBuildBarsTotal) || 1);
    if (left <= 0) {
      state.autoComposerEnergyBuildActive = false;
      return;
    }
    const completed = Math.max(0, total - left + 1);
    const t = clamp(completed / total, 0, 1);
    const eased = t * t * (3 - 2 * t);
    const start = clamp(Number(state.autoComposerEnergyBuildStart) || 0.58, 0, 1);
    const target = clamp(Number(state.autoComposerEnergyBuildTarget) || 0.9, 0, 1);
    const nextEnergy = clamp(lerp(start, target, eased), 0, 1);
    state.autoComposerEnergy = nextEnergy;
    state.autoComposerIntensity = clamp(Math.max(Number(state.autoComposerIntensity) || 0.55, 0.4 + nextEnergy * 0.45), 0, 1);
    state.autoComposerStability = clamp(Math.min(Number(state.autoComposerStability) || 0.72, 0.88 - nextEnergy * 0.3), 0, 1);
    state.autoComposerEnergyBuildBarsLeft = left - 1;
    if (state.autoComposerEnergyBuildBarsLeft <= 0) {
      state.autoComposerEnergyBuildActive = false;
      state.autoComposerEnergy = target;
      refreshAutoComposerStatus(`build complete ${Math.round(target * 100)}%`);
    }
    refreshAutoComposerControls();
  }

  window.stepAutoComposerEnergyBuildBar = stepAutoComposerEnergyBuildBar;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stepAutoComposerEnergyBuildBar cargado');
})();
