/**
 * AUTO-MIGRATED: enforceAudioOutputProfile (Fase 3)
 */
(function() {
  'use strict';

  function enforceAudioOutputProfile(profile = performanceProfile) {
    const key = Object.prototype.hasOwnProperty.call(AUDIO_OUTPUT_BY_PERF_PROFILE, profile) ? profile : "balanced";
    const preset = AUDIO_OUTPUT_BY_PERF_PROFILE[key];
    let changed = 0;
    const compInput = document.getElementById("masterComp");
    const fuzzInput = document.getElementById("masterFuzz");
    const ceilingInput = document.getElementById("masterCeiling");
    if (compInput && Number(compInput.value) > preset.compMax) {
      compInput.value = String(preset.compMax);
      compInput.dispatchEvent(new Event("input", { bubbles: true }));
      changed += 1;
    }
    if (fuzzInput && Number(fuzzInput.value) > preset.fuzzMax) {
      fuzzInput.value = String(preset.fuzzMax);
      fuzzInput.dispatchEvent(new Event("input", { bubbles: true }));
      changed += 1;
    }
    if (ceilingInput && Number(ceilingInput.value) < preset.ceilingMin) {
      ceilingInput.value = String(preset.ceilingMin);
      ceilingInput.dispatchEvent(new Event("input", { bubbles: true }));
      changed += 1;
    }
    if (masterSafetyTrim && audioCtx) {
      const trim = Number(masterSafetyTrim.gain.value) || 1;
      if (state.playing) {
        // En reproducción no subimos trim automáticamente para evitar cambios de timbre/volumen.
        const safeUpper = Math.min(trim, preset.safetyTrimTarget);
        if (trim > safeUpper + 0.001) {
          masterSafetyTrim.gain.setTargetAtTime(safeUpper, audioCtx.currentTime, 0.09);
          changed += 1;
        }
      } else if (trim < preset.safetyTrimTarget) {
        masterSafetyTrim.gain.setTargetAtTime(preset.safetyTrimTarget, audioCtx.currentTime, 0.09);
        changed += 1;
      }
    }
    return changed > 0;
  }

  window.enforceAudioOutputProfile = enforceAudioOutputProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] enforceAudioOutputProfile cargado');
})();
