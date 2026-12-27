/**
 * AUTO-MIGRATED: stopSawBladeEngine (Fase 3)
 */
(function() {
  'use strict';

  function stopSawBladeEngine() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    try {
      if (sawBladeState.outputGain) {
        sawBladeState.outputGain.gain.cancelScheduledValues(now);
        sawBladeState.outputGain.gain.setValueAtTime(0, now);
      }
      if (sawBladeState.exciterGain) {
        sawBladeState.exciterGain.gain.cancelScheduledValues(now);
        sawBladeState.exciterGain.gain.setValueAtTime(0, now);
      }
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'stop-sawblade-engine.js · stopSawBladeEngine');
      // noop
    }
  
    try {
      sawBladeState.noiseSource?.stop(now + 0.001);
    } catch {
      // noop
    }
    try {
      sawBladeState.vibratoOsc?.stop(now + 0.001);
    } catch {
      // noop
    }
  
    [
      sawBladeState.noiseSource,
      sawBladeState.frictionFilter,
      sawBladeState.noiseColorFilter,
      sawBladeState.exciterGain,
      sawBladeState.toneOsc,
      sawBladeState.toneGain,
      sawBladeState.outputGain,
      sawBladeState.vibratoOsc,
      sawBladeState.vibratoGain,
      ...sawBladeState.resonators,
      ...sawBladeState.resonatorGains,
    ].forEach((node) => {
      if (!node || typeof node.disconnect !== "function") return;
      try {
        node.disconnect();
      } catch {
        // noop
      }
    });
  
    sawBladeState.noiseSource = null;
    sawBladeState.frictionFilter = null;
    sawBladeState.noiseColorFilter = null;
    sawBladeState.exciterGain = null;
    sawBladeState.toneOsc = null;
    sawBladeState.toneGain = null;
    sawBladeState.outputGain = null;
    sawBladeState.vibratoOsc = null;
    sawBladeState.vibratoGain = null;
    sawBladeState.resonators = [];
    sawBladeState.resonatorGains = [];
    sawBladeState.lastAppliedNodes = null;
    sawBladeState.pointerDown = false;
    sawBladeState.currentPressure = 0;
    updateSawBladeReadout();
  }

  window.stopSawBladeEngine = stopSawBladeEngine;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopSawBladeEngine cargado');
})();
