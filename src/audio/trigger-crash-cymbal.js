/**
 * AUTO-MIGRATED: triggerCrashCymbal (Fase 3)
 */
(function() {
  'use strict';

  const SEGUNDOS_ENTRE_GONGS = 20;
  let ultimoGongDelKit = -Infinity;

  function triggerCrashCymbal(time = null, velocity = 1) {
    // En arabic los platos no son percusión árabe → suprimir (solo darbuka).
    if (typeof maybeTriggerFlamencoDrum === "function" && maybeTriggerFlamencoDrum("crash", time, velocity)) return;
    if (typeof maybeTriggerArabicDrum === "function" && maybeTriggerArabicDrum("crash", time, velocity)) return;
    if (typeof maybeTriggerLatinDrum === "function" && maybeTriggerLatinDrum("crash", time, velocity)) return;
    const ctx = state.audioContext || (typeof audioCtx !== 'undefined' ? audioCtx : null);
    const when = Number.isFinite(time) ? time : (ctx?.currentTime || 0);
    const finalVelocity = Number(velocity) === 0 ? 0 : Math.max(0.5, Math.min(1.2, Number(velocity) || 1)); // cero es cero (caza 08-28: fader 0 → ||1 = crash a TOPE)
    if (finalVelocity === 0) return;

    // En el kit de chapa el crash es un GONG de verdad (11-01, «los gongs no paran»): un acontecimiento, no un plato. Uno cada 20 s.
    if (String(state.autoComposerGenre || '').toLowerCase() === 'industrial') {
      if (when - ultimoGongDelKit >= 0 && when - ultimoGongDelKit < SEGUNDOS_ENTRE_GONGS) return;
      ultimoGongDelKit = when;
    }

    // Platillo REAL si la batería real está activa. Antes caía SIEMPRE a triggerHat con
    // openness 1.0 → un crash sonaba como hi-hat ABIERTO y los samples crash.wav cargados
    // no se usaban nunca.
    if (typeof realDrumsActiveNow === "function" && realDrumsActiveNow()
        && typeof triggerRealDrumSample === "function"
        && triggerRealDrumSample("crash", finalVelocity, when)) return;

    if (typeof triggerHat === 'function' && ctx) {
      const target = (channels?.hihat?.input) || (typeof masterBus !== 'undefined' ? masterBus : ctx.destination);
      // Cuerpo principal del crash
      triggerHat(ctx, target, when, Math.min(1.2, finalVelocity * 1.08), 1.0);
      // Cola/brillo ligero para distinguirlo del hi-hat abierto
      triggerHat(ctx, target, when + 0.012, Math.min(1.05, finalVelocity * 0.62), 0.85);
      return;
    }

    if (!state.drumSynthProcessor) return;
    state.drumSynthProcessor.port.postMessage({
      type: 'trigger',
      drum: 'hihat',
      time: when,
      velocity: Math.min(1.15, finalVelocity),
      params: { openness: 1.0 }
    });

    if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) devLog("Crash", "Triggered at section start");
  }

  window.triggerCrashCymbal = triggerCrashCymbal;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerCrashCymbal cargado');
})();
