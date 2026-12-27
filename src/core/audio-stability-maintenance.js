/**
 * AUTO-MIGRATED: runAudioStabilityMaintenance (Fase 3)
 */
(function() {
  'use strict';

  function runAudioStabilityMaintenance(options = {}) {
    const { aggressive = false } = options;
    if (!audioCtx || !state.playing) return 0;
    let fixes = 0;
    const driveInput = document.getElementById("drive");
    const fuzzInput = document.getElementById("masterFuzz");
    const compInput = document.getElementById("masterComp");
    const ceilingInput = document.getElementById("masterCeiling");
    const delayInput = document.getElementById("returnDelayLevel");
    const reverbInput = document.getElementById("returnReverbLevel");
    const driveMax = aggressive ? 14 : 16;
    if (driveInput && Number(driveInput.value) > driveMax) {
      driveInput.value = String(driveMax);
      queueUiElementEvent(driveInput, "input");
      fixes += 1;
    }
    const fuzzMax = aggressive ? 0.16 : 0.22;
    if (fuzzInput && Number(fuzzInput.value) > fuzzMax) {
      fuzzInput.value = String(fuzzMax);
      queueUiElementEvent(fuzzInput, "input");
      fixes += 1;
    }
    const compMax = aggressive ? 0.62 : 0.72;
    if (compInput && Number(compInput.value) > compMax) {
      compInput.value = String(compMax);
      queueUiElementEvent(compInput, "input");
      fixes += 1;
    }
    const ceilingMin = aggressive ? 0.92 : 0.9;
    if (ceilingInput && Number(ceilingInput.value) < ceilingMin) {
      ceilingInput.value = String(ceilingMin);
      queueUiElementEvent(ceilingInput, "input");
      fixes += 1;
    }
    const delayMax = aggressive ? 0.34 : 0.42;
    if (delayInput && Number(delayInput.value) > delayMax) {
      delayInput.value = String(delayMax);
      queueUiElementEvent(delayInput, "input");
      fixes += 1;
    }
    const reverbMax = aggressive ? 0.4 : 0.5;
    if (reverbInput && Number(reverbInput.value) > reverbMax) {
      reverbInput.value = String(reverbMax);
      queueUiElementEvent(reverbInput, "input");
      fixes += 1;
    }
    if (masterSafetyTrim) {
      const trim = Number(masterSafetyTrim.gain.value) || 1;
      const trimTarget = aggressive ? 0.9 : 0.86;
      if (trim < (aggressive ? 0.84 : 0.78)) {
        masterSafetyTrim.gain.setTargetAtTime(trimTarget, audioCtx.currentTime, aggressive ? 0.06 : 0.08);
        fixes += 1;
      }
    }
    if (enforceAudioOutputProfile(performanceProfile)) fixes += 1;
    return fixes;
  }

  window.runAudioStabilityMaintenance = runAudioStabilityMaintenance;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAudioStabilityMaintenance cargado');
})();
