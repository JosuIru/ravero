// Velocidad por step del beat sequencer (acentos, ghost notes, reset).
// Migrados del monolito app.js (lote 90). Estado en state.patternVelocities
// (mapa trackName -> array de 64). Consumidos vía window.* desde la UI del
// beat sequencer y el AI Music Creator.
(function () {
  "use strict";

  // Fija la velocidad de un step (0.1-1.5), creando el array del track si hace falta.
  function setStepVelocity(trackName, stepIndex, velocityValue) {
    if (!state.patternVelocities[trackName]) {
      state.patternVelocities[trackName] = new Array(64).fill(1);
    }
    const safeStep = Math.max(0, Math.min(63, Math.floor(stepIndex)));
    const safeVelocity = Math.max(0.1, Math.min(1.5, Number(velocityValue) || 1));
    state.patternVelocities[trackName][safeStep] = safeVelocity;
    return true;
  }

  // Velocidad de un step (1 por defecto si no hay dato).
  function getStepVelocity(trackName, stepIndex) {
    const safeStep = Math.max(0, Math.min(63, Math.floor(stepIndex)));
    return state.patternVelocities?.[trackName]?.[safeStep] ?? 1;
  }

  // Convierte un step en ghost note (velocidad baja, 0.3).
  function setGhostNote(trackName, stepIndex) {
    return setStepVelocity(trackName, stepIndex, 0.3);
  }

  // Convierte un step en acento (velocidad alta, 1.2).
  function setAccentNote(trackName, stepIndex) {
    return setStepVelocity(trackName, stepIndex, 1.2);
  }

  // Resetea la velocidad de un step a normal (1.0).
  function resetStepVelocity(trackName, stepIndex) {
    return setStepVelocity(trackName, stepIndex, 1);
  }

  // Resetea todas las velocidades de un track a normal.
  function resetTrackVelocities(trackName) {
    if (state.patternVelocities[trackName]) {
      state.patternVelocities[trackName] = new Array(64).fill(1);
    }
    return true;
  }

  // Alias de resetTrackVelocities para compatibilidad con AI Music Creator.
  function clearTrackVelocities(trackName) {
    return resetTrackVelocities(trackName);
  }

  window.setStepVelocity = setStepVelocity;
  window.getStepVelocity = getStepVelocity;
  window.setGhostNote = setGhostNote;
  window.setAccentNote = setAccentNote;
  window.resetStepVelocity = resetStepVelocity;
  window.resetTrackVelocities = resetTrackVelocities;
  window.clearTrackVelocities = clearTrackVelocities;
})();
