/**
 * AUTO-MIGRATED: setSonifyInstrumentMute (Fase 3)
 */
(function() {
  'use strict';

  function setSonifyInstrumentMute(muted, immediate = false) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const transition = immediate ? 0.001 : 0.03;
    if (instrumentBus) {
      instrumentBus.gain.cancelScheduledValues(now);
      if (muted) {
        instrumentBus.gain.setTargetAtTime(0, now, transition);
      } else {
        instrumentBus.gain.setTargetAtTime(Math.max(0.0001, state.instrumentVol), now, transition);
      }
    }
    if (instrumentReverbSend) {
      instrumentReverbSend.gain.cancelScheduledValues(now);
      if (muted) {
        instrumentReverbSend.gain.setTargetAtTime(0, now, transition);
      } else {
        instrumentReverbSend.gain.setTargetAtTime(Math.max(0.0001, state.instrumentReverb), now, transition);
      }
    }
    if (instrumentDisperseFeedback) {
      instrumentDisperseFeedback.gain.cancelScheduledValues(now);
      if (muted) {
        instrumentDisperseFeedback.gain.setTargetAtTime(0, now, transition);
      } else {
        const depth = Math.max(0, Math.min(1, state.instrumentDisperse));
        instrumentDisperseFeedback.gain.setTargetAtTime(0.08 + depth * 0.62, now, 0.05);
      }
    }
  }

  window.setSonifyInstrumentMute = setSonifyInstrumentMute;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setSonifyInstrumentMute cargado');
})();
