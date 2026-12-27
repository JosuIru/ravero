/**
 * AUTO-COMPOSER — Rejilla de acentos compartida (SHARED_ACCENT_GRID)
 *
 * La batería toca con el groove del género (get-step-timing.js vía schedule-note:
 * timing×swing + contorno de velocity + acentos de downbeat). Este módulo refleja sobre
 * las notas melódicas la parte de ese groove que NO les llega por otro lado:
 *
 *  - velocity: mismo contorno del groove + acentos de downbeat, pero ATENUADO por
 *    SHARED_ACCENT_AMOUNT — la dinámica natural de un lead no es la de un hihat,
 *    lo compartido es DÓNDE cae el peso, no cuánto pesa.
 *  - timing: NADA. Lo pone getStepTiming, que corre para todas las pistas antes de
 *    llegar aquí. Este módulo lo aplicaba encima —flam de 44 ms en jazz, 19 en celta—
 *    hasta el 2026-09-14; el detalle, medido, está dentro de la función.
 *
 * Sin componente aleatorio: el jitter humano ya lo pone humanizeMelodyNote por voz;
 * aquí va solo la parte sistemática (la que crea el "ir a una").
 *
 *        window.SHARED_ACCENT_AMOUNT (0..1, default 0.6, solo afecta a velocity)
 */
(function() {
  'use strict';

  // Cache reutilizado para no crear un objeto por nota (el GC churn es el cuello
  // de botella medido del AutoDJ, no las fugas).
  const accentResultCache = { time: 0, velocity: 1 };

  function applySharedAccentToMelodicNote(step, playTime, velocity, stepDur) {
    accentResultCache.time = playTime;
    accentResultCache.velocity = velocity;
    if (typeof window.getGrooveTemplate !== 'function') return accentResultCache;

    const state = window.state || {};
    const groove = window.getGrooveTemplate(state.autoComposerGenre);
    if (!groove || !Array.isArray(groove.timing) || !Array.isArray(groove.velocity)) {
      return accentResultCache;
    }

    const stepIdx = step % 16;

    // EL TIMING YA VENÍA PUESTO: ESTE MÓDULO LO APLICABA DOS VECES (2026-09-14).
    //
    // La cabecera de arriba dice que los clips melódicos "disparaban SIN nada de eso". Era falso
    // ya cuando se escribió (07-02): el ÚNICO llamador es track-step-trigger.js:933, y el
    // `playTime` que le llega sale de schedule-note.js:465, que llama a getStepTiming para TODAS
    // las pistas —melódicas incluidas, ahí está `lead`/`keys`/`brass` en KNOWN_SUP— desde el
    // refactor de mayo. Así que groove.timing, el swingOffset y el jitter de conjunto se sumaban
    // una vez en getStepTiming y OTRA aquí encima.
    //
    // Medido a 130 BPM (paso 115 ms), batería vs melódica en el mismo step:
    //   jazz  (swing 0,58): la 2ª corchea del pulso a 44 ms en la batería y a 88 en la melodía
    //                       — el tresillo puro son 77, o sea que el solista caía MÁS TARDE que
    //                       el tresillo mientras el batería lo clavaba. 44 ms de flam.
    //   celtic (swing 0,12): 19 ms de flam, el que el panel enseñaba como "fuera de rejilla
    //                       med 29 ms" con el usuario oyendo "quieren tocar muy rápido".
    // El lilt celta no creó el defecto; sólo lo hizo audible al ser el primer desplazamiento
    // grande que no dependía del mando de swing.
    //
    // El arreglo es quitar el timing, no atenuarlo: lo que este módulo quería —que la melodía
    // se desplace LO MISMO que la batería— es exactamente lo que getStepTiming ya hace, y es la
    // única forma de que vayan a una. Aquí se queda lo que sí es propio de las melódicas: los
    // acentos de velocity. Si algún día otra ruta llama con un tiempo crudo, el groove hay que
    // traerlo de getStepTiming, no recalcularlo aquí.
    const generoSwingGrid = String(state.autoComposerGenre || '').toLowerCase();
    accentResultCache.time = playTime;

    // Velocity: contorno del groove + los mismos refuerzos de downbeat que la
    // batería (get-step-timing.js), atenuados hacia 1.0 por SHARED_ACCENT_AMOUNT.
    let accentContour = Number(groove.velocity[stepIdx]) || 1;
    // COMPÁS PROPIO (2026-08-23, balcánica "a golpes"): el refuerzo 0/4/8/12 es aritmética
    // de 4/4. En un aksak (7/8: pulsos 0/5/9) reforzaba HUECOS y el cojo no recibía nada —
    // relieve contra el compás. Si el género expone sus acentos, se refuerzan ESOS; el
    // primero es el 1. Mismo gancho que usa el director de compás.
    const acentosPropios = (typeof window.balkanAcentosDelAksak === 'function'
      && /balkan|balcan/.test(generoSwingGrid)) ? window.balkanAcentosDelAksak() : null;
    if (Array.isArray(acentosPropios) && acentosPropios.length) {
      if (stepIdx === acentosPropios[0]) accentContour *= 1.08;
      else if (acentosPropios.includes(stepIdx)) accentContour *= 1.04;
    } else if (stepIdx === 0) {
      accentContour *= 1.08;
    } else if (stepIdx === 4 || stepIdx === 8 || stepIdx === 12) {
      accentContour *= 1.04;
    }
    const accentAmountRaw = Number(window.SHARED_ACCENT_AMOUNT);
    const accentAmount = Number.isFinite(accentAmountRaw)
      ? Math.max(0, Math.min(1, accentAmountRaw))
      : 0.6;
    const attenuatedAccentMul = 1 + (accentContour - 1) * accentAmount;
    accentResultCache.velocity = Math.max(0.05, Math.min(1.3, velocity * attenuatedAccentMul));
    return accentResultCache;
  }

  window.applySharedAccentToMelodicNote = applySharedAccentToMelodicNote;
  console.log('[AutoComposer.SharedAccentGrid] Modulo cargado');
})();
