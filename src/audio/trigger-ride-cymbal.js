/**
 * triggerRideCymbal: hit de ride (no crash). Implementacion via hi-hat con
 * openness media (~0.5), velocity boost y decay mayor. No es sample real pero
 * simula el sustain metalico caracteristico. Se usa para patterns de rock/metal
 * en chorus/build donde el ride marca el 4x4 del kit.
 */
(function() {
  'use strict';

  function triggerRideCymbal(time, velocity = 0.85) {
    // En arabic los platos no son percusión árabe → suprimir (solo darbuka).
    if (typeof maybeTriggerFlamencoDrum === "function" && maybeTriggerFlamencoDrum("ride", time, velocity)) return;
    if (typeof maybeTriggerArabicDrum === "function" && maybeTriggerArabicDrum("ride", time, velocity)) return;
    if (typeof maybeTriggerLatinDrum === "function" && maybeTriggerLatinDrum("ride", time, velocity)) return;
    if (typeof triggerHat !== 'function' || typeof audioCtx === 'undefined' || !audioCtx) return;
    const target = (channels?.hihat?.input) || (typeof masterBus !== 'undefined' ? masterBus : audioCtx.destination);
    const finalVelocity = Math.max(0.35, Math.min(1.1, velocity));
    // Ride REAL si la batería real está activa (antes caía siempre a triggerHat → sonaba
    // a hi-hat y el sample ride.wav cargado no se usaba).
    if (typeof realDrumsActiveNow === "function" && realDrumsActiveNow()
        && typeof triggerRealDrumSample === "function"
        && triggerRealDrumSample("ride", finalVelocity, Number.isFinite(time) ? time : audioCtx.currentTime)) return;
    // Ride menos explosivo que crash, con ping inicial y cola metálica moderada.
    triggerHat(audioCtx, target, time, finalVelocity, 0.68);
    triggerHat(audioCtx, target, time + 0.018, finalVelocity * 0.42, 0.36);
  }

  window.triggerRideCymbal = triggerRideCymbal;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[RideCymbal] Modulo cargado');
})();
