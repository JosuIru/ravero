/**
 * AUTO-MIGRATED: applyAutoDjEffectsLimiter (Fase 3)
 */
(function() {
  'use strict';

  function applyAutoDjEffectsLimiter(genreKey) {
    if (!audioCtx) return 0;
  
    // Límites máximos de efectos por tipo de género
    const effectsLimits = {
      // Géneros con menos reverb (más secos/agresivos)
      techno: { reverb: 0.28, delay: 0.22 },
      hardtechno: { reverb: 0.20, delay: 0.18 },
      industrial: { reverb: 0.25, delay: 0.20 },
      drumandbass: { reverb: 0.22, delay: 0.18 },
      dubstep: { reverb: 0.24, delay: 0.16 },
      metal: { reverb: 0.22, delay: 0.14 },
      punk: { reverb: 0.18, delay: 0.12 },
      trap: { reverb: 0.30, delay: 0.24 },
      // Géneros con más efectos permitidos
      trance: { reverb: 0.42, delay: 0.35 },
      ambient: { reverb: 0.55, delay: 0.45 },
      lofi: { reverb: 0.45, delay: 0.38 },
      house: { reverb: 0.35, delay: 0.30 },
      // Default
      mixed: { reverb: 0.35, delay: 0.28 },
    };
  
    const limits = effectsLimits[genreKey] || effectsLimits.mixed;
    let changes = 0;
  
    // Limitar reverb
    const currentReverb = Number(state.returnReverbLevel) || 0;
    if (currentReverb > limits.reverb && fxReverbWet?.gain) {
      state.returnReverbLevel = limits.reverb;
      // Ya, y cancelando un gesto de sección pendiente: si no, al llegar su compás devolvería la reverb de antes del tope.
      if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(fxReverbWet.gain, limits.reverb, audioCtx, 0.1);
      else fxReverbWet.gain.setTargetAtTime(limits.reverb, audioCtx.currentTime, 0.1);
      const reverbInput = document.getElementById("returnReverbLevel");
      if (reverbInput) reverbInput.value = String(limits.reverb);
      changes++;
    }
  
    // Limitar delay
    const currentDelay = Number(state.returnDelayLevel) || 0;
    if (currentDelay > limits.delay && fxDelayWet?.gain) {
      state.returnDelayLevel = limits.delay;
      if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(fxDelayWet.gain, limits.delay, audioCtx, 0.1);
      else fxDelayWet.gain.setTargetAtTime(limits.delay, audioCtx.currentTime, 0.1);
      const delayInput = document.getElementById("returnDelayLevel");
      if (delayInput) delayInput.value = String(limits.delay);
      changes++;
    }
  
    return changes;
  }

  window.applyAutoDjEffectsLimiter = applyAutoDjEffectsLimiter;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAutoDjEffectsLimiter cargado');
})();
