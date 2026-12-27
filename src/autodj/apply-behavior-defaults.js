/**
 * AUTO-MIGRATED: applyAutoDjBehaviorDefaults (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjBehaviorDefaults(mode = state.autoComposerBehaviorMode) {
    const key = AUTO_DJ_BEHAVIOR_MODES.has(mode) ? mode : "club";
    const defaults = key === "smooth"
      ? { intensity: 0.42, energy: 0.42, stability: 0.84, tempoRps: 0.9 }
      : (key === "aggressive"
        ? { intensity: 0.78, energy: 0.82, stability: 0.52, tempoRps: 2.3 }
        : { intensity: 0.58, energy: 0.58, stability: 0.72, tempoRps: 1.6 });
    state.autoComposerIntensity = defaults.intensity;
    state.autoComposerEnergy = defaults.energy;
    state.autoComposerStability = defaults.stability;
    state.autoComposerTempoRps = defaults.tempoRps;
    state.autoComposerRiffIntensity = key === "aggressive" ? "hard" : (key === "smooth" ? "soft" : "medium");
    state.autoComposerBarCounter = 0;
    state.autoComposerCycleCounter = 0;
    window.autoComposerLastSongCycleIndex = 0;
    refreshAutoComposerControls();
  }

  window.applyAutoDjBehaviorDefaults = applyAutoDjBehaviorDefaults;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjBehaviorDefaults cargado');
})();
