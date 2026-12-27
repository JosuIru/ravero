/**
 * AUTO-MIGRATED: setMasterEqBands (Fase 3)
 */
(function() {
  'use strict';

  function setMasterEqBands(low, mid, high) {
    state.masterEqLow = Math.max(-12, Math.min(12, Number(low) || 0));
    state.masterEqMid = Math.max(-12, Math.min(12, Number(mid) || 0));
    state.masterEqHigh = Math.max(-12, Math.min(12, Number(high) || 0));
    // Por la rejilla: un gesto de sección cae en su compás y lo «ya» cancela el gesto pendiente (rejilla-del-compas.js).
    const fijar = (param, valor) => (window.RejillaDelCompas ? window.RejillaDelCompas.programarValor(param, valor, window.audioCtx) : (param.value = valor));
    if (masterEqLowNode) fijar(masterEqLowNode.gain, state.masterEqLow);
    if (masterEqMidNode) fijar(masterEqMidNode.gain, state.masterEqMid);
    if (masterEqHighNode) fijar(masterEqHighNode.gain, state.masterEqHigh);
    const lowInput = document.getElementById("masterEqLow");
    const midInput = document.getElementById("masterEqMid");
    const highInput = document.getElementById("masterEqHigh");
    if (lowInput) lowInput.value = String(state.masterEqLow);
    if (midInput) midInput.value = String(state.masterEqMid);
    if (highInput) highInput.value = String(state.masterEqHigh);
  }

  window.setMasterEqBands = setMasterEqBands;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setMasterEqBands cargado');
})();
