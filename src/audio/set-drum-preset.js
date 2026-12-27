/**
 * AUTO-MIGRATED: setDrumPreset (Fase 3)
 */
(function() {
  'use strict';

  function setDrumPreset(trackName, presetName) {
    if (!TRACKS_SET.has(trackName)) {
      console.warn(`[setDrumPreset] Track inválido: ${trackName}`);
      return false;
    }
  
    const validPresets = DRUM_PRESETS[trackName];
    if (!validPresets || !validPresets.includes(presetName)) {
      console.warn(`[setDrumPreset] Preset "${presetName}" inválido para track "${trackName}". Válidos: ${validPresets?.join(", ")}`);
      return false;
    }
  
    // Aplicar parámetros del preset
    const presetParams = DRUM_PRESET_PARAMS[trackName]?.[presetName];
    if (presetParams) {
      state.drumSounds[trackName] = {
        ...state.drumSounds[trackName],
        preset: presetName,
        ...presetParams,
      };
    } else {
      state.drumSounds[trackName].preset = presetName;
    }
  
    // Si es kick, sincronizar con los parámetros legacy
    if (trackName === "kick") {
      state.kickTune = state.drumSounds.kick.pitch;
      state.kickBoom = state.drumSounds.kick.decay;
      // Actualizar UI si existe
      const tuneSlider = document.getElementById("kickTune");
      const boomSlider = document.getElementById("kickBoom");
      if (tuneSlider) tuneSlider.value = String(state.kickTune);
      if (boomSlider) boomSlider.value = String(state.kickBoom);
    }
  
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log(`[Drums] ${trackName} preset: ${presetName}`);
    }
    return true;
  }

  window.setDrumPreset = setDrumPreset;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setDrumPreset cargado');
})();
