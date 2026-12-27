/**
 * COLCHÓN ADAPTATIVO — más música programada por delante cuando nadie toca (2026-11-03).
 * ================================================================================================
 * Plan de fluidez, fase 1.2 (docs/PLAN-FLUIDEZ-2026-11-03.md). El usuario: «cada vez que hay varios procesos en
 * mi ordenador se ralentiza, bugea y atasca la música». El planificador corre en el hilo principal y solo deja
 * 0,18-0,30 s de notas en cola: basta que el sistema le quite el núcleo ese rato (otro programa, el recolector
 * de basura, un compás caro) para que se acabe lo programado y salgan notas tarde o en ráfaga. Con el AutoDJ
 * sonando solo, nadie necesita esa respuesta inmediata —cambiar de género o de cara ya cae en frontera de
 * compás—, así que se programa COLCHON_EN_CRUCERO_S más por delante. El empalme de género ya lo hacía (0,9 s,
 * scheduler.js) y es lo que quitó el parón al cambiar de género; esto lo extiende a toda la canción.
 *
 * Lo que se paga es que un cambio que pasa por el secuenciador (silenciar una pista, editar un paso) suena
 * cuando se acaba lo ya programado. Por eso cualquier pulsación o tecla en la página lo devuelve al de siempre
 * durante SEGUNDOS_TRAS_TOCAR; las notas tocadas a mano (teclado, pads, mando) no pasan por esta cola y nunca
 * llevaron este retraso. Al parar, el máster se cierra y lo que quedaba en cola no se oye (playback-stop.js).
 *
 * Crece poco a poco (no se programa de golpe medio segundo de notas en un solo tic) y cae de golpe.
 *
 *   ColchonAdaptativo.segundosDeMas()   lo que el planificador suma a scheduleAhead en este tic.
 *   ColchonAdaptativo.pasoQueSuena()    el paso absoluto que SE OYE ahora. playbackStepCounter es el último
 *                                       PROGRAMADO: con el colchón va hasta ~0,8 s por delante, y lo que late con
 *                                       la música (el pulso del escenario, el cambio de imagen) se adelantaba.
 *   ColchonAdaptativo.estado()          para varas.
 */
(function () {
  'use strict';

  // APAGADO (2026-11-03 noche, el usuario tras subirlo: «no tiene bombo», «apenas se oye percusión», «hemos perdido
  // mucho de la composición»). Los contadores de voces del motor —el pool de la batería del worklet, el de
  // instrumentos y el gobernador de carga por voz (vozConCarga: fuera el abanico, pads que ceden)— cuentan también
  // lo que está EN COLA. Con 0,9 s por delante se creían el doble de cargados y recortaban: robaban el bombo aún
  // sin sonar y soltaban capas. El worklet ya no cuenta lo pendiente (drum-synth-processor.js); los otros dos
  // siguen. Vuelve cuando cuenten solo lo que suena (y con eval:pcflojo --fondo y el espía por paso delante).
  const COLCHON_EN_CRUCERO_S = 0;
  const SEGUNDOS_TRAS_TOCAR = 8;
  const CRECIMIENTO_POR_TIC_S = 0.02;

  let colchonActualS = 0;
  let ultimoToqueMs = -Infinity;

  function alTocar() {
    ultimoToqueMs = performance.now();
    colchonActualS = 0;
  }

  function hayQueQuedarseCorto() {
    const estado = window.state;
    if (!estado || estado.playing !== true || estado.autoComposerEnabled !== true) return true;
    return performance.now() - ultimoToqueMs < SEGUNDOS_TRAS_TOCAR * 1000;
  }

  function segundosDeMas() {
    if (hayQueQuedarseCorto()) { colchonActualS = 0; return 0; }
    colchonActualS = Math.min(COLCHON_EN_CRUCERO_S, colchonActualS + CRECIMIENTO_POR_TIC_S);
    return colchonActualS;
  }

  function pasoQueSuena() {
    const estado = window.state;
    const programado = Number(estado?.playbackStepCounter);
    if (!Number.isFinite(programado)) return 0;
    const contexto = window.audioCtx;
    const duracionDelPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const proximoPaso = Number(estado.nextNoteTime);
    if (!contexto || !(duracionDelPaso > 0) || !Number.isFinite(proximoPaso)) return Math.max(0, programado);
    // playbackStepCounter ya cuenta el último programado (= su índice + 1) y nextNoteTime es la hora del siguiente:
    // los pasos que aún no han empezado a sonar son los que caben entre ahora y esa hora.
    const pasosEnCola = Math.max(0, Math.ceil((proximoPaso - Number(contexto.currentTime)) / duracionDelPaso));
    return Math.max(0, programado - pasosEnCola);
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    // En captura y pasivos: se enteran de todo sin estorbar a nadie.
    document.addEventListener('pointerdown', alTocar, { capture: true, passive: true });
    document.addEventListener('keydown', alTocar, { capture: true, passive: true });
  }

  window.ColchonAdaptativo = {
    segundosDeMas,
    alTocar,
    pasoQueSuena,
    estado: () => ({
      colchonS: Math.round(colchonActualS * 1000) / 1000,
      segundosDesdeElUltimoToque: Number.isFinite(ultimoToqueMs) ? Math.round((performance.now() - ultimoToqueMs) / 1000) : null,
    }),
  };
})();
