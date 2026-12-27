/**
 * AUTO-MIGRATED: refreshPdcInspectorUi (Fase 3)
 */
(function() {
  'use strict';

  function refreshPdcInspectorUi() {
    // Guard: durante la carga este consumidor puede correr antes de que
    // channel-defaults.js exporte la función → evita el ReferenceError que abortaba.
    if (typeof window.ensureExtraLatencyDefaults === 'function') window.ensureExtraLatencyDefaults();
    const ids = {
      instrument: "pdcInstrumentMs",
      theremin: "pdcThereminMs",
      returnDelay: "pdcReturnDelayMs",
      returnReverb: "pdcReturnReverbMs",
    };
    Object.entries(ids).forEach(([key, id]) => {
      const input = document.getElementById(id);
      if (input) input.value = String(state.extraLatencyMs[key] ?? 0);
    });
    const maxLatencyMs = Math.max(
      getMaxChannelLatencyMs(),
      state.extraLatencyMs.instrument,
      state.extraLatencyMs.theremin,
      state.extraLatencyMs.returnDelay,
      state.extraLatencyMs.returnReverb,
    );
    const summary = document.getElementById("pdcSummary");
    if (summary) {
      summary.textContent = `PDC max: ${Math.round(maxLatencyMs)} ms · Inst ${Math.round(state.extraLatencyMs.instrument)} · Theremin ${Math.round(state.extraLatencyMs.theremin)} · Dly ${Math.round(state.extraLatencyMs.returnDelay)} · Rev ${Math.round(state.extraLatencyMs.returnReverb)}`;
    }
  }

  window.refreshPdcInspectorUi = refreshPdcInspectorUi;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] refreshPdcInspectorUi cargado');
})();
