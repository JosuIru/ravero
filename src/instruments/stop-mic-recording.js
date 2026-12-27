/**
 * AUTO-MIGRATED: stopInstrumentMicRecording (Fase 3)
 */
(function() {
  'use strict';

  function stopInstrumentMicRecording() {
    if (!instrumentMicRecorder || instrumentMicRecorder.state === "inactive") {
      instrumentMicRecording = false;
      refreshInstrumentMicButtons();
      return;
    }
    try {
      instrumentMicRecorder.stop();
      updateInstrumentMicStatus("Sampler de micro: procesando toma...");
    } catch {
      instrumentMicRecording = false;
      refreshInstrumentMicButtons();
      stopInstrumentMicStreamTracks();
    }
  }

  window.stopInstrumentMicRecording = stopInstrumentMicRecording;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopInstrumentMicRecording cargado');
})();
