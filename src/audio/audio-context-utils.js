// Utilidades de CICLO DE VIDA del AudioContext (no del grafo de audio audible). Migradas del
// monolito app.js (lote 113). Gestionan despertar/suspender el contexto y los bindings de
// desbloqueo por gesto; NO tocan curvas, drives ni ganancias → no alteran el sonido.
//
// Deps globales (todas en runtime vía el global lexical scope compartido con app.js):
// USE_TRANSPORT_WORKLET, transportWorkletNode, transportWorkletReady, audioCtx,
// audioContextAutoSuspendTimerId (let, REASIGNADO aquí), TimerRegistry, state, songImportPlaying,
// songSynthEnabled, songSynthOscillator, instrumentMicRecording, thereminState, sawBladeState,
// sonifyHardMuted, sonifyDroneOsc, audioUnlockBindingsAttached (let, REASIGNADO),
// warmupAudioFromUserGesture (src/core/warmup-audio-gesture.js).
(function () {
  "use strict";

  // ¿El transporte corre sobre el AudioWorklet (en vez del scheduler JS)?
  function hasWorkletTransport() {
    return Boolean(USE_TRANSPORT_WORKLET && transportWorkletNode && transportWorkletReady);
  }

  // Cancela el temporizador que suspende el AudioContext por inactividad.
  function cancelAudioContextIdleSuspendTimer() {
    if (audioContextAutoSuspendTimerId) {
      TimerRegistry.clear(audioContextAutoSuspendTimerId);
      audioContextAutoSuspendTimerId = null;
    }
  }

  // ¿Hay algo sonando/grabando que exija mantener el contexto despierto?
  function shouldKeepAudioContextAwake() {
    if (!audioCtx) return false;
    if (state.playing) return true;
    if (state.isRecording) return true;
    if (songImportPlaying) return true;
    if (songSynthEnabled && songSynthOscillator) return true;
    if (instrumentMicRecording) return true;
    if (thereminState?.active) return true;
    if (sawBladeState?.active) return true;
    if (!sonifyHardMuted || !!sonifyDroneOsc) return true;
    // Con algún móvil del mando conectado, despierto (ver src/core/audio-context.js, 02-10).
    if (window.MandoMovil && typeof window.MandoMovil.mandos === 'function' && window.MandoMovil.mandos() > 0) return true;
    return false;
  }

  // Resucita el AudioContext si está suspendido (y cancela el suspend pendiente).
  function resumeAudioContextIfNeeded() {
    cancelAudioContextIdleSuspendTimer();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch((e) => {
        console.debug('[AudioCtx] Resume ignorado:', e.message);
      });
    }
  }

  // Engancha el desbloqueo del audio al primer gesto del usuario (pointer/teclado).
  function attachAudioUnlockBindings() {
    if (audioUnlockBindingsAttached) return;
    const unlock = () => warmupAudioFromUserGesture();
    document.addEventListener("pointerdown", unlock, { capture: true, passive: true });
    document.addEventListener("keydown", unlock, { capture: true });
    audioUnlockBindingsAttached = true;
  }

  // BUS DEL MISMO CONTEXTO (2026-09-17, informe: "cannot connect to an AudioNode belonging to a different
  // audio context" en la capa granular). Treinta capas se enganchaban a window.musicBus/masterBus/drumsBus
  // sin mirar de qué AudioContext son; con el export offline o tras reconstruir el grafo, el connect revienta
  // y la capa calla. Devuelve el primer candidato del contexto dado, o su destination.
  function busDelContexto(contexto, ...candidatos) {
    const valido = candidatos.find((nodo) => nodo && typeof nodo.connect === 'function' && (!contexto || !nodo.context || nodo.context === contexto));
    const destino = valido || (contexto ? contexto.destination : (candidatos.find(Boolean) || null));
    // Con ?solo= (escucha.html, «solo lo nuevo») estas capas sin canal salen por una mordaza: src/sesion/solo-por-url.js.
    const solo = window.SoloPorUrl;
    return solo && typeof solo.mordazaPara === 'function' ? solo.mordazaPara(destino, candidatos) : destino;
  }
  window.busDelContexto = busDelContexto;
  window.hasWorkletTransport = hasWorkletTransport;
  window.cancelAudioContextIdleSuspendTimer = cancelAudioContextIdleSuspendTimer;
  window.shouldKeepAudioContextAwake = shouldKeepAudioContextAwake;
  window.resumeAudioContextIfNeeded = resumeAudioContextIfNeeded;
  window.attachAudioUnlockBindings = attachAudioUnlockBindings;
})();
