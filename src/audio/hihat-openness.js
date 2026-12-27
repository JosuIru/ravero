// Control del "openness" (abierto/cerrado) por step del hi-hat.
// Migrados del monolito app.js (lote 14). Estado en state.hihatOpenness (array de 64).
// Consumidos vía window.* desde la UI del beat sequencer.
(function () {
  "use strict";

  // Fija el openness (0=cerrado, 1=abierto) de un step, creando el array si hace falta.
  function setHihatOpenness(stepIndex, opennessValue) {
    if (!state.hihatOpenness) {
      state.hihatOpenness = new Array(64).fill(0);
    }
    const safeStep = Math.max(0, Math.min(63, Math.floor(stepIndex)));
    const safeOpenness = Math.max(0, Math.min(1, Number(opennessValue) || 0));
    state.hihatOpenness[safeStep] = safeOpenness;
    return true;
  }

  // Openness de un step (0 si no hay dato).
  function getHihatOpenness(stepIndex) {
    const safeStep = Math.max(0, Math.min(63, Math.floor(stepIndex)));
    return state.hihatOpenness?.[safeStep] ?? 0;
  }

  function setHihatOpen(stepIndex) {
    return setHihatOpenness(stepIndex, 1);
  }

  function setHihatClosed(stepIndex) {
    return setHihatOpenness(stepIndex, 0);
  }

  // Alterna abierto/cerrado según el valor actual.
  function toggleHihatOpenness(stepIndex) {
    const currentOpenness = getHihatOpenness(stepIndex);
    return setHihatOpenness(stepIndex, currentOpenness > 0.5 ? 0 : 1);
  }

  // Resetea todos los steps a cerrado (0).
  function clearHihatOpenness() {
    if (state.hihatOpenness) {
      state.hihatOpenness = new Array(64).fill(0);
    }
    return true;
  }

  // Resetea todos los hi-hats a cerrado, recreando el array siempre (existiera o no).
  function resetHihatOpenness() {
    state.hihatOpenness = new Array(64).fill(0);
    return true;
  }

  window.setHihatOpenness = setHihatOpenness;
  window.getHihatOpenness = getHihatOpenness;
  window.setHihatOpen = setHihatOpen;
  window.setHihatClosed = setHihatClosed;
  window.toggleHihatOpenness = toggleHihatOpenness;
  window.clearHihatOpenness = clearHihatOpenness;
  window.resetHihatOpenness = resetHihatOpenness;
})();
