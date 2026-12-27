/**
 * AUTO-MIGRATED: setDrumParam (Fase 3)
 */
(function() {
  'use strict';

  function setDrumParam(trackName, paramName, value) {
    if (!TRACKS_SET.has(trackName)) {
      console.warn(`[setDrumParam] Track inválido: ${trackName}`);
      return false;
    }
  
    if (!DRUM_PARAMS_LIST.includes(paramName)) {
      console.warn(`[setDrumParam] Parámetro inválido: ${paramName}. Válidos: ${DRUM_PARAMS_LIST.join(", ")}`);
      return false;
    }
  
    // Validar rangos
    const paramRanges = {
      pitch: { min: -24, max: 24 },
      decay: { min: 0, max: 1 },
      attack: { min: 0, max: 1 },
      filter: { min: 0, max: 1 },
      drive: { min: 0, max: 1 },
      volume: { min: 0, max: 1 },
    };
  
    const range = paramRanges[paramName];
    const clampedValue = Math.max(range.min, Math.min(range.max, value));
  
    state.drumSounds[trackName][paramName] = clampedValue;
  
    // Sincronizar parámetros legacy del kick
    if (trackName === "kick") {
      if (paramName === "pitch") {
        state.kickTune = clampedValue;
        const tuneSlider = document.getElementById("kickTune");
        if (tuneSlider) tuneSlider.value = String(clampedValue);
      } else if (paramName === "decay") {
        state.kickBoom = clampedValue;
        const boomSlider = document.getElementById("kickBoom");
        if (boomSlider) boomSlider.value = String(clampedValue);
      }
    }
  
    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
      console.log(`[Drums] ${trackName}.${paramName} = ${clampedValue}`);
    }
    return true;
  }

  window.setDrumParam = setDrumParam;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setDrumParam cargado');
})();
