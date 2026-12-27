/**
 * AUTO-MIGRATED: setInstrumentSampleBuffer (Fase 3)
 */
(function() {
  'use strict';

  function setInstrumentSampleBuffer(buffer, name = "") {
    instrumentSampleBuffer = buffer || null;
    instrumentSampleName = buffer ? String(name || "Mic Take") : "";
    if (!instrumentSampleBuffer) {
      instrumentSampleVariantBuffers = [];
      instrumentSampleVariantIndex = 0;
    }
    if (instrumentSampleBuffer) {
      const secs = Math.max(0, instrumentSampleBuffer.duration || 0);
      updateInstrumentMicStatus(`Sampler de micro: ${instrumentSampleName || "toma"} cargada (${secs.toFixed(2)}s).`);
    } else {
      updateInstrumentMicStatus("Sampler de micro: sin muestra cargada.");
    }
    refreshInstrumentMicButtons();
  }

  window.setInstrumentSampleBuffer = setInstrumentSampleBuffer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setInstrumentSampleBuffer cargado');
})();
