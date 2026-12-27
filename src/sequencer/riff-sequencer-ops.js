// Operaciones del riff sequencer (envoltorios finos sobre window.riffSequencerInstance).
// Migradas del monolito app.js (lotes 115 y 122). Deps globales (runtime): window.riffSequencerInstance
// (fuente única tras lote 108), RiffSequencer (clase, src/core/riff-sequencer.js), state.
(function () {
  "use strict";

  // Crea la instancia del RiffSequencer (null si la clase no está disponible). [lote 122]
  function initRiffSequencer() {
    if (typeof RiffSequencer === 'undefined') {
      console.warn('[RiffSequencer] Clase no disponible');
      return null;
    }
    window.riffSequencerInstance = new RiffSequencer();
    console.log('[RiffSequencer] Inicializado');
    return window.riffSequencerInstance;
  }

  // Activa/desactiva el motor de riffs.
  function setRiffSequencerEnabled(enabled) {
    state.riffSequencer.enabled = enabled;
  }

  // Carga un preset de riff para una pista (instancia perezosa).
  function loadRiffPreset(trackId, presetName) {
    if (!window.riffSequencerInstance) {
      window.riffSequencerInstance = initRiffSequencer();
    }
    if (window.riffSequencerInstance) {
      window.riffSequencerInstance.loadPreset(trackId, presetName);
      state.riffSequencer.activeRiffs[trackId] = presetName;
      console.log(`[RiffSequencer] Preset "${presetName}" cargado para ${trackId}`);
    }
  }

  // Establece un riff personalizado (array de pasos) para una pista.
  function setCustomRiff(trackId, riffSteps) {
    if (!window.riffSequencerInstance) {
      window.riffSequencerInstance = initRiffSequencer();
    }
    if (window.riffSequencerInstance) {
      window.riffSequencerInstance.setRiff(trackId, riffSteps);
      state.riffSequencer.activeRiffs[trackId] = 'custom';
      console.log(`[RiffSequencer] Riff personalizado establecido para ${trackId}`);
    }
  }

  // Datos de trigger del riff en el step actual (null si desactivado o sin riff). Hot path.
  function getRiffTriggerData(trackId, step, bpm) {
    if (!state.riffSequencer.enabled || !window.riffSequencerInstance) return null;
    if (!state.riffSequencer.activeRiffs[trackId]) return null;
    return window.riffSequencerInstance.getTriggerData(trackId, step, bpm || state.bpm);
  }

  // Lista de presets de riff disponibles.
  function getRiffPresetList() {
    if (!window.riffSequencerInstance) {
      window.riffSequencerInstance = initRiffSequencer();
    }
    return window.riffSequencerInstance ? window.riffSequencerInstance.getPresetList() : [];
  }

  // Limpia el riff de una pista.
  function clearRiff(trackId) {
    if (window.riffSequencerInstance) {
      window.riffSequencerInstance.clearRiff(trackId);
      delete state.riffSequencer.activeRiffs[trackId];
    }
  }

  window.initRiffSequencer = initRiffSequencer;
  window.setRiffSequencerEnabled = setRiffSequencerEnabled;
  window.loadRiffPreset = loadRiffPreset;
  window.setCustomRiff = setCustomRiff;
  window.getRiffTriggerData = getRiffTriggerData;
  window.getRiffPresetList = getRiffPresetList;
  window.clearRiff = clearRiff;
})();
