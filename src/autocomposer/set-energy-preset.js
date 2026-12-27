/**
 * AUTO-MIGRATED: setAutoComposerEnergyPreset (Fase 3)
 */
(function() {
  'use strict';

  function setAutoComposerEnergyPreset(value, label = "groove") {
    const normalizedLabel = String(label || "groove").toLowerCase();
    const energy = clamp(Number(value), 0, 1);
    state.autoComposerEnergyBuildActive = false;
    state.autoComposerEnergyBuildBarsLeft = 0;
    state.autoComposerEnergyBuildBarsTotal = 0;
    state.autoComposerEnergy = energy;
    if (normalizedLabel === "calm") {
      state.autoComposerIntensity = 0.42;
      state.autoComposerStability = 0.84;
    } else if (normalizedLabel === "peak") {
      state.autoComposerIntensity = 0.82;
      state.autoComposerStability = 0.58;
      state.autoComposerRiffIntensity = "hard";
    } else {
      state.autoComposerIntensity = 0.58;
      state.autoComposerStability = 0.72;
      if (normalizedLabel === "calm") state.autoComposerRiffIntensity = "soft";
    }
    refreshAutoComposerControls();
    refreshAutoComposerStatus(`energy ${Math.round(energy * 100)}% (${normalizedLabel})`);
  }

  window.setAutoComposerEnergyPreset = setAutoComposerEnergyPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setAutoComposerEnergyPreset cargado');
})();
