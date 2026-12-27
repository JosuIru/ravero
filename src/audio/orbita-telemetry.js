/**
 * TELEMETRÍA DE A BORDO 🛰 (modo órbita) — el reloj por compás de todo lo que le pasa a la nave.
 *
 * Aquí vivían los pitidos (07-12) y la constelación de cuatro máquinas (10-21). Se retiraron el 2026-12-26: eran tonos fijos
 * sorteados cada vez, y «no parecían diálogos entre máquinas». Quien habla ahora es orbita-dialogo.js. Queda lo que hacía falta de
 * verdad: calcular a qué hora empieza el compás que se está componiendo y repartírselo al vacío, la señal, las órbitas de percusión,
 * el motor y el diálogo.
 *
 * Llamada por compás desde run-bar (patrón applyOrbitaDrums; el tick DEBE vivir en el carril vivo — lección de las máquinas de
 * sección muertas).
 */
(function () {
  'use strict';

  function busSalida() {
    return window.busDelContexto(window.audioCtx, window.musicBus, window.masterBus);
  }

  function applyOrbitaTelemetry(state) {
    state = state || window.state;
    if (!state || typeof window.isIngravidezOrbitaMode !== 'function' || !window.isIngravidezOrbitaMode()) {
      window.OrbitaVacio?.retirar?.();   // fuera de órbita no queda siseo (ver orbita-vacio.js)
      window.OrbitaVacio?.apagarDialogo?.();   // ni las cuerdas de la estela de las voces (orbita-dialogo.js)
      return;
    }
    const ctx = window.audioCtx;
    // Sin exigir `state === 'running'` (2026-10-21): en el render OFFLINE (radio, export, la vara
    // de oído) el contexto está 'suspended' hasta startRendering y la telemetría NUNCA sonaba
    // ahí — órbita llegaba a la radio sin su nave. El reloj offline es el ancla del paso.
    if (!ctx || ctx.state === 'closed') return;
    // EL COMPÁS QUE SE COMPONE, NO EL QUE ACABA (2026-12-26, medido en un render): run-bar corre en el último paso del compás, con
    // el contador todavía en él, y lo que se programa cae en el siguiente (`inicioCompas`). Con el número del que acababa, la nave
    // entera iba un compás tarde: el motor rugía encima del pico y la transmisión no caía en su 1. En el compás 0, que se prepara
    // antes de sonar, el contador está en 0 y sigue saliendo 0.
    const compas = Math.floor((Math.max(0, Number(state.playbackStepCounter) || 0) + 1) / (window.STEPS || 16));
    const oleada = (typeof window.orbitaWave01AtBar === 'function') ? window.orbitaWave01AtBar(compas) : 0.5;

    // INICIO DEL COMPÁS que se va a componer: ancla del último paso programado + un paso. En vivo
    // cae dentro del lookahead del scheduler (en rejilla, no "ahora + un poco"); en offline es
    // la única hora válida. Si no hay ancla (primer compás), el reloj del contexto.
    const bpm = Number(state.bpm) || 130;
    const duracionPaso = 60 / bpm / 4;
    const ancla = Number(window.__ultimoPasoProgramadoEn);
    const inicioCompas = Number.isFinite(ancla) && ancla > 0 ? ancla + duracionPaso : ctx.currentTime + 0.02;
    if (window.OrbitaVacio) {
      window.OrbitaVacio.aplicar(ctx, busSalida(), oleada, inicioCompas, window.OrbitaVacio.enApagon?.(compas));
      window.OrbitaVacio.aplicarSenal?.(ctx, busSalida(), compas, inicioCompas, duracionPaso * (window.STEPS || 16));
      // Las órbitas de percusión y el motor que arranca hacia el pico (orbita-orbitas.js, orbita-motor.js, 12-08).
      window.OrbitaVacio.aplicarOrbitas?.(ctx, busSalida(), compas, inicioCompas, duracionPaso);
      window.OrbitaVacio.aplicarMotor?.(ctx, busSalida(), compas, inicioCompas, duracionPaso);
      window.OrbitaVacio.aplicarDialogo?.(ctx, busSalida(), compas, inicioCompas, duracionPaso);
    }
  }
  window.applyOrbitaTelemetry = applyOrbitaTelemetry;
})();
