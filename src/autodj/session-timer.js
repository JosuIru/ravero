/**
 * AUTO-DJ — Temporizador de SESIÓN ("para cuando termine el tiempo").
 *
 * Caso de uso: dejar el AutoDJ de fondo (p.ej. ingravidez para dormir) y que se
 * detenga solo tras la duración elegida — con FUNDIDO suave en los últimos
 * segundos, no un corte seco.
 *
 *  - UI: <select id="autoDjSessionDuration"> (minutos; 0 = sin límite).
 *  - Armado: al activar el AutoDJ (set-enabled) o al cambiar el select con el
 *    AutoDJ ya activo. Desarmado al desactivar el AutoDJ.
 *  - Tick: checkAutoDjSessionTimer() desde runAutoComposerBar (cada compás; sin
 *    timers propios que queden sueltos).
 *  - Parada: fade del masterBus en los últimos FADE_SECONDS → stop() del
 *    transporte + setAutoComposerEnabled(false) + restaurar la ganancia.
 */
(function() {
  'use strict';

  const FADE_SECONDS = 18;

  function getState() { return window.state || {}; }

  // masterBus/audioCtx son globals LÉXICOS de app.js (let → NO cuelgan de window):
  // hay que referenciarlos por identificador con guard de typeof.
  function getMasterGainNode() {
    try {
      if (typeof masterBus !== 'undefined' && masterBus && masterBus.gain) return masterBus;
    } catch (e) { window.RedDeFallos?.avisar(e, "sin masterBus léxico"); }
    return (window.masterBus && window.masterBus.gain) ? window.masterBus : null;
  }
  function getAudioCtx() {
    try {
      if (typeof audioCtx !== 'undefined' && audioCtx) return audioCtx;
    } catch (e) { window.RedDeFallos?.avisar(e, "sin audioCtx léxico"); }
    return window.audioCtx || null;
  }

  function readSelectedMinutes() {
    const select = document.getElementById('autoDjSessionDuration');
    const minutes = select ? Number(select.value) : 0;
    return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
  }

  function armAutoDjSessionTimer() {
    const state = getState();
    const minutes = readSelectedMinutes();
    if (!minutes) {
      disarmAutoDjSessionTimer();
      return null;
    }
    state.autoDjSessionEndsAtMs = Date.now() + minutes * 60000;
    state.autoDjSessionFadeStarted = false;
    state.autoDjSessionPrevMasterGain = null;
    if (typeof window.autoDjLog === 'function') {
      window.autoDjLog(` Sesión con temporizador: ${minutes} min`);
    }
    return state.autoDjSessionEndsAtMs;
  }

  function disarmAutoDjSessionTimer() {
    const state = getState();
    // Si el fade llegó a empezar, restaurar la ganancia del master.
    restoreMasterGain(state);
    state.autoDjSessionEndsAtMs = null;
    state.autoDjSessionFadeStarted = false;
  }

  function restoreMasterGain(state) {
    if (state.autoDjSessionPrevMasterGain == null) return;
    try {
      const bus = getMasterGainNode();
      const ctx = getAudioCtx();
      if (bus && ctx) {
        bus.gain.cancelScheduledValues(ctx.currentTime);
        bus.gain.setValueAtTime(state.autoDjSessionPrevMasterGain, ctx.currentTime);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "sin master, nada que restaurar"); }
    state.autoDjSessionPrevMasterGain = null;
  }

  // Llamado cada compás desde runAutoComposerBar.
  function checkAutoDjSessionTimer() {
    const state = getState();
    const endsAt = Number(state.autoDjSessionEndsAtMs);
    if (!Number.isFinite(endsAt) || endsAt <= 0) return;
    if (!state.autoComposerEnabled) { disarmAutoDjSessionTimer(); return; }
    const remainingMs = endsAt - Date.now();

    // Fundido de salida en los últimos FADE_SECONDS (suave, tipo sleep-timer).
    if (remainingMs <= FADE_SECONDS * 1000 && !state.autoDjSessionFadeStarted) {
      state.autoDjSessionFadeStarted = true;
      try {
        const bus = getMasterGainNode();
        const ctx = getAudioCtx();
        if (bus && ctx) {
          state.autoDjSessionPrevMasterGain = Number(bus.gain.value) || 1;
          // setTargetAtTime exponencial: con timeConstant = t/4 llega ~98% al final.
          bus.gain.setTargetAtTime(0.0001, ctx.currentTime, Math.max(1, remainingMs / 1000) / 4);
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "sin fade: parará en seco igualmente"); }
      if (typeof window.showToast === 'function') {
        window.showToast('Auto DJ: terminando la sesión…', { duration: 4000 });
      }
    }

    if (remainingMs > 0) return;

    // Tiempo cumplido: parar todo y dejar el estado limpio para la próxima.
    disarmAutoDjSessionTimer();
    try {
      if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(false);
    } catch (e) { window.RedDeFallos?.avisar(e, "seguir con el stop"); }
    try {
      if (typeof window.stop === 'function') window.stop();
    } catch (e) { window.RedDeFallos?.avisar(e, "transporte ya parado"); }
    // El stop corta el audio; restaurar la ganancia (ya en silencio) para que
    // el próximo play no arranque mudo.
    restoreMasterGain(state);
    if (typeof window.showToast === 'function') {
      window.showToast('Auto DJ: sesión terminada (temporizador)', { duration: 6000 });
    }
    console.log('[AutoDJ] Sesión detenida por temporizador');
  }

  // Cambiar la duración con el AutoDJ activo re-arma el temporizador desde ahora.
  document.addEventListener('change', (event) => {
    if (!event.target || event.target.id !== 'autoDjSessionDuration') return;
    const state = getState();
    if (state.autoComposerEnabled) armAutoDjSessionTimer();
  });

  window.armAutoDjSessionTimer = armAutoDjSessionTimer;
  window.disarmAutoDjSessionTimer = disarmAutoDjSessionTimer;
  window.checkAutoDjSessionTimer = checkAutoDjSessionTimer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoDjSessionTimer] Módulo cargado');
})();
