/**
 * AUTO-MIGRATED: performAutoDjGenreTransition (Fase 3)
 */
(function() {
  'use strict';

  // Id de la transición de EQ en curso (módulo, no local): permite cancelar la
  // anterior antes de empezar otra. Sin esto, cambios de género rápidos solapaban
  // varios setInterval interpolando el MISMO master EQ a la vez (glitch + fuga).
  let activeTransitionTimerId = null;

  function performAutoDjGenreTransition(newGenre, transitionBars = 4) {
    const transitionMs = transitionBars * (60000 / (state.bpm || 120)) * 4;
    const steps = 8;
    const stepMs = transitionMs / steps;
  
    const oldTone = AUTO_COMPOSER_TONE_PROFILES[state.autoComposerGenre] || {};
    const newTone = AUTO_COMPOSER_TONE_PROFILES[newGenre] || {};
  
    // Cancelar la transición de EQ previa si sigue en curso (evita solapar interpoladores).
    if (activeTransitionTimerId !== null) {
      try { TimerRegistry.clear(activeTransitionTimerId); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      activeTransitionTimerId = null;
    }

    let currentStep = 0;

    const transitionTimerId = TimerRegistry.setInterval(() => {
      currentStep++;
      const blend = currentStep / steps;
  
      // Interpolar EQ del máster hacia el tono del género nuevo.
      // ESTABA ROTO Y LANZABA (2026-08-17, cazado por check:reads): leía `masterEqLow`,
      // `masterEqMid` y `masterEqHigh`, que NO son los nodos de audio —esos se llaman
      // masterEq*Node— sino los `id` de los sliders de index.html, que el navegador expone
      // como propiedades de window. Al ser elementos son truthy, así que se entraba en el
      // `if` y `masterEqLow.gain` era undefined → TypeError en CADA tick del intervalo,
      // antes de llegar al `if (currentStep >= steps)`: el EQ no interpolaba nada y la
      // transición no se completaba nunca ni limpiaba su timer.
      // Ahora se usa la vía oficial (setMasterEqBands), que escribe state + nodos + sliders
      // y aplica el clamp de ±12 dB, en vez de tocar los nodos por la espalda.
      const mezclarBanda = (desde, hasta, actual) => (
        Number.isFinite(desde) && Number.isFinite(hasta) ? desde + (hasta - desde) * blend : actual
      );
      if (typeof setMasterEqBands === "function") {
        setMasterEqBands(
          mezclarBanda(oldTone.eqLow, newTone.eqLow, state.masterEqLow),
          mezclarBanda(oldTone.eqMid, newTone.eqMid, state.masterEqMid),
          mezclarBanda(oldTone.eqHigh, newTone.eqHigh, state.masterEqHigh),
        );
      }

      if (currentStep >= steps) {
        TimerRegistry.clear(transitionTimerId);
        activeTransitionTimerId = null;
        console.log(`[Auto DJ] Transición a ${newGenre} completada`);
      }
    }, stepMs);
    activeTransitionTimerId = transitionTimerId;
  
    console.log(`[Auto DJ] Transición gradual a ${newGenre} (${transitionBars} compases)`);
  }

  window.performAutoDjGenreTransition = performAutoDjGenreTransition;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] performAutoDjGenreTransition cargado');
})();
