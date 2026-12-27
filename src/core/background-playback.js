/**
 * BACKGROUND PLAYBACK — "modo coche": seguir sonando con la pantalla bloqueada.
 * ============================================================================
 * Web Audio puro NO cuenta como "media playback" para el sistema operativo: al
 * bloquear la pantalla o pasar la pestaña a segundo plano, Android/iOS pueden
 * suspender el AudioContext y la música se corta — inutilizable en el coche.
 *
 * La solución estándar: enrutar el máster (post-limiter) por el
 * MediaStreamAudioDestinationNode que YA existe para el grabador
 * (create-audio-graph.js) hacia un elemento <audio> oculto. Un <audio>
 * reproduciendo SÍ es "media" para el SO → la pestaña sobrevive en segundo
 * plano, aparece la notificación multimedia y los controles llegan por
 * Bluetooth/AVRCP (volante del coche) vía la MediaSession API.
 *
 * SUSTITUYE la salida directa, no la duplica: el <audio> añade latencia de
 * pipeline (~50-200 ms) y sonar por ambas rutas a la vez produce eco/flanging.
 * Al activar, la ganancia del monitor directo (directMonitorGain, el último
 * nodo antes de audioCtx.destination) baja a 0 con una rampa corta; el grafo
 * sigue conectado a destination (silencioso) para conservar el reloj de render.
 *
 * Fallback (iOS Safari históricamente reproduce "mudo" un srcObject de Web
 * Audio): si a los ~2.5 s el elemento no avanza, se restaura el monitor
 * directo y se conserva solo la metadata de MediaSession.
 *
 * Activación: desde un GESTO (política de autoplay) — el botón play de la
 * fachada móvil llama a BackgroundPlayback.enable(). Opt-out global:
 * window.BACKGROUND_PLAYBACK = false.
 */
(function () {
  'use strict';

  const METADATA_REFRESH_MS = 5000;
  const ELEMENT_MUTE_CHECK_MS = 2500;
  const ELEMENT_ADVANCE_POLL_MS = 400;

  let backgroundAudioElement = null;
  let elementOutputActive = false; // true = el sonido sale por el <audio>, no por destination
  let elementBroken = false;       // true = el <audio> no avanza (iOS mudo): nunca desviar por él
  let sessionActive = false;       // true = enable() completó (aunque sea solo-metadata)
  let metadataTimerId = null;
  let screenWakeLock = null;
  let visibilityHandlerAttached = false;

  function isBackgroundPlaybackAllowed() {
    return window.BACKGROUND_PLAYBACK !== false
      && typeof window.getMasterMediaStream === 'function';
  }

  function isActive() {
    return sessionActive;
  }

  // RUTA ÚNICA (fix 2026-08-18: "no se ven play/pausa en la barra de notificaciones de Android").
  // El intento anterior mantenía el <audio> MUTEADO en primer plano para evitar la latencia del
  // pipeline de media, y solo desviaba la salida al ocultarse la página. Pero Chrome/Android NO
  // crea la sesión multimedia (ni la notificación, ni los controles del volante) mientras el
  // elemento está muteado o a volumen 0: la MediaSession exige reproducción AUDIBLE. Sin sesión
  // creada en primer plano, al bloquear la pantalla ya no aparece.
  // Por eso el sonido sale SIEMPRE por el <audio> y la salida directa queda a 0 (ruta única, sin
  // eco). Coste conocido: ~50-200 ms de latencia de pipeline. Volver al comportamiento anterior:
  // (knob retirado el 2026-10-17: maduro, inlineado).
  function usaRutaUnicaPorElemento() {
    return true;
  }

  // SOLO EN MÓVIL (2026-11-08, «no sale por la segunda salida; los clics sí, el audio no»): el
  // escritorio no mata Web Audio en segundo plano, así que el desvío no hace falta allí — y rompía
  // las salidas elegidas (salidas-de-audio.js): la música se iba por este <audio>, que suena por la
  // salida POR DEFECTO, y directMonitorGain quedaba a 0 aguas ARRIBA de la principal y la segunda
  // (los clics de prueba entran después de él: por eso se oían). En escritorio la sesión queda
  // solo con la metadata, como el reserva de iOS.
  function esMovilReal() {
    return window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE === true);
  }

  // ---------------------------------------------------------------------------
  // Ruta de audio: monitor directo ↔ elemento <audio>
  // ---------------------------------------------------------------------------

  function rampDirectMonitorGain(targetValue) {
    const monitorGain = window.directMonitorGain;
    const ctx = window.audioCtx;
    if (!monitorGain || !ctx) return;
    try {
      const now = ctx.currentTime;
      monitorGain.gain.cancelScheduledValues(now);
      monitorGain.gain.setValueAtTime(monitorGain.gain.value, now);
      // Rampa corta: evita el click del corte seco al conmutar de ruta.
      monitorGain.gain.linearRampToValueAtTime(targetValue, now + 0.02);
    } catch (_e) {
      try { monitorGain.gain.value = targetValue; } catch (_e2) { window.RedDeFallos?.anotar(_e2, 'background-playback.js · rampDirectMonitorGain'); /* noop */ }
    }
  }

  function ensureAudioElement() {
    if (backgroundAudioElement) return backgroundAudioElement;
    const el = document.createElement('audio');
    el.id = 'backgroundPlaybackAudio';
    // Oculto pero en el DOM: algunos navegadores pausan elementos desconectados.
    el.style.display = 'none';
    el.setAttribute('playsinline', '');
    (document.body || document.documentElement).appendChild(el);
    backgroundAudioElement = el;
    return el;
  }

  function restoreDirectOutput() {
    rampDirectMonitorGain(1);
    elementOutputActive = false;
  }

  // ---------------------------------------------------------------------------
  // MediaSession: metadata + controles de pantalla de bloqueo / volante
  // ---------------------------------------------------------------------------

  // El texto y la carátula los construye src/core/now-playing-metadata.js, compartido con
  // el modo radio: aquí había una copia propia que firmaba como 'Mesa de Mezclas — AutoDJ'
  // (nombre viejo) mientras la radio firmaba 'Ravero' → la misma app con dos nombres en la
  // pantalla del coche. Y sin carátula, que es el hueco gris que se veía en el salpicadero.
  function refreshNowPlaying() {
    if (typeof window.publicarQueSuenaRavero !== 'function') return;
    const playing = Boolean(window.state && window.state.playing);
    window.publicarQueSuenaRavero({
      album: 'Sesión en directo',
      estado: playing ? 'playing' : 'paused',
    });
  }

  function skipToNextGenre() {
    // "Siguiente pista" en el coche = salto de género. En modo combinar el
    // remix del par ya hace de "canción nueva"; en el resto, encolar el género
    // siguiente para la frontera de frase (empalme musical, no corte seco).
    try {
      const genreSelect = document.getElementById('autoComposerGenre');
      const mode = genreSelect ? String(genreSelect.value) : '';
      if (mode === 'mixed' && typeof window.applyMixedModeRemix === 'function') {
        // Mismo criterio de "runtime lite" que run-bar (hasConstrainedPerfBudget):
        // en móvil honesto el remix rota solo entre géneros baratos.
        window.applyMixedModeRemix({
          liteMode: window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_ULTRALITE === true,
        });
      } else if (typeof window.pickNextAutoComposerGenre === 'function'
        && typeof window.setAutoComposerGenre === 'function') {
        const next = window.pickNextAutoComposerGenre();
        if (next) window.setAutoComposerGenre(next, { mode: 'queued' });
      }
      refreshNowPlaying();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · skipToNextGenre'); /* noop */ }
  }

  function rerollCurrentSong() {
    try {
      const st = window.state || {};
      if (typeof window.rerollAutoComposerSongVariation === 'function') {
        window.rerollAutoComposerSongVariation(st.autoComposerGenre);
      }
      refreshNowPlaying();
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · rerollCurrentSong'); /* noop */ }
  }

  function attachMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    const bind = (action, handler) => {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · bind'); /* acción no soportada */ }
    };
    bind('play', () => {
      window.AudioContextManager?.resumeAudioContextIfNeeded?.();
      if (backgroundAudioElement) backgroundAudioElement.play().catch(() => { /* reintenta el próximo gesto */ });
      const st = window.state || {};
      if (!st.playing && typeof window.togglePlay === 'function') window.togglePlay();
      refreshNowPlaying();
    });
    bind('pause', () => {
      // Pausa SIMÉTRICA con 'play' (togglePlay): antes hacía window.stop() → "pausa" en el
      // volante PARABA el transporte y perdía la canción. El <audio> sigue vivo (silencio):
      // la notificación multimedia no desaparece y "play" desde el bloqueo reanuda.
      const st = window.state || {};
      if (st.playing) {
        if (typeof window.togglePlay === 'function') window.togglePlay();
        else if (typeof window.stop === 'function') window.stop();
      }
      refreshNowPlaying();
    });
    bind('nexttrack', skipToNextGenre);
    bind('previoustrack', rerollCurrentSong);
  }

  // ---------------------------------------------------------------------------
  // Wake Lock (refuerzo con pantalla ENCENDIDA — el SO lo libera solo al apagarla;
  // quien sostiene el audio en segundo plano es el <audio>+MediaSession, no esto)
  // ---------------------------------------------------------------------------

  function requestScreenWakeLock() {
    if (!navigator.wakeLock || document.hidden || screenWakeLock) return;
    navigator.wakeLock.request('screen').then((lock) => {
      screenWakeLock = lock;
      lock.addEventListener('release', () => { screenWakeLock = null; });
    }).catch(() => { /* sin soporte o denegado: no es crítico */ });
  }

  function releaseScreenWakeLock() {
    if (!screenWakeLock) return;
    try { screenWakeLock.release(); } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · releaseScreenWakeLock'); /* noop */ }
    screenWakeLock = null;
  }

  // CONMUTACIÓN DIFERIDA DE RUTA (fix "en móvil va fatal"): antes enable() desviaba TODO el audio
  // por el <audio> desde el primer tap de play → +50-200ms de pipeline de media y stutter en tier
  // bajo, EN PRIMER PLANO, donde no hace falta. Ahora en primer plano suena la salida DIRECTA
  // (el <audio> corre MUTEADO para mantener viva la MediaSession/notificación) y el desvío solo
  // se activa al ocultar la página (pantalla bloqueada/segundo plano = donde el SO mataría Web
  // Audio puro). Al volver, se restaura la directa. Desmutear un elemento YA reproduciendo no
  // requiere gesto → el cambio en visibilitychange es legal para el autoplay.
  function switchToElementOutput() {
    if (!sessionActive || !backgroundAudioElement || elementBroken) return;
    try {
      backgroundAudioElement.muted = false;
      backgroundAudioElement.volume = 1;
      if (backgroundAudioElement.paused) backgroundAudioElement.play().catch(() => { /* sin gesto: quedará la directa */ });
      elementOutputActive = true;
      rampDirectMonitorGain(0);
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · switchToElementOutput'); /* noop */ }
  }

  // Vuelta a la salida directa. En ruta única solo se usa como RESCATE (elemento roto/pausado por
  // el SO): el elemento NO se mutea, porque mutearlo destruye la sesión multimedia del sistema.
  function switchToDirectOutput() {
    restoreDirectOutput();
    if (backgroundAudioElement && !usaRutaUnicaPorElemento()) {
      try { backgroundAudioElement.muted = true; } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · switchToDirectOutput'); /* noop */ }
    }
  }

  function handleVisibilityChange() {
    if (!sessionActive) return;
    if (document.hidden) {
      // Pantalla bloqueada / segundo plano: AHORA sí, la ruta <audio> sostiene el sonido.
      switchToElementOutput();
      return;
    }
    // Al volver a primer plano: con ruta única se mantiene el <audio> como salida (conmutar
    // apagaría la notificación); en el modo antiguo se recupera la directa, sin latencia.
    if (usaRutaUnicaPorElemento()) switchToElementOutput();
    else switchToDirectOutput();
    requestScreenWakeLock();
    try {
      const ctx = window.audioCtx;
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { /* noop */ });
    } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · handleVisibilityChange'); /* noop */ }
  }

  // ---------------------------------------------------------------------------
  // API pública
  // ---------------------------------------------------------------------------

  function startMetadataTimer() {
    if (metadataTimerId !== null) return;
    metadataTimerId = window.TimerRegistry
      ? window.TimerRegistry.setInterval(refreshNowPlaying, METADATA_REFRESH_MS, 'audio')
      : setInterval(refreshNowPlaying, METADATA_REFRESH_MS);
  }

  function stopMetadataTimer() {
    if (metadataTimerId === null) return;
    if (window.TimerRegistry) window.TimerRegistry.clear(metadataTimerId);
    else clearInterval(metadataTimerId);
    metadataTimerId = null;
  }

  /** Llamar SIEMPRE dentro de un gesto de usuario (política de autoplay). */
  function enable() {
    if (sessionActive || !isBackgroundPlaybackAllowed()) return;
    const stream = window.getMasterMediaStream();
    if (!stream) return; // el grafo aún no existe; el próximo play lo reintenta

    const el = ensureAudioElement();
    if (el.srcObject !== stream) el.srcObject = stream;

    sessionActive = true;
    attachMediaSessionHandlers();
    refreshNowPlaying();
    startMetadataTimer();
    requestScreenWakeLock();
    if (!visibilityHandlerAttached) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      visibilityHandlerAttached = true;
    }

    // El elemento arranca AUDIBLE: es la condición que Android exige para publicar la
    // notificación multimedia. En modo antiguo (flag a false) arranca muteado como antes.
    if (!esMovilReal()) {
      elementBroken = true; // nunca desviar por el <audio>: la salida directa sigue sonando
      return;
    }
    el.muted = !usaRutaUnicaPorElemento();
    el.volume = 1;
    // Si el SO pausa el elemento (llamada, pérdida del proceso de media) mientras es LA salida,
    // no dejar el audio huérfano: reintentar y, si no, volver a la directa (se recupera al volver).
    if (!el.__pauseHandlerAttached) {
      el.__pauseHandlerAttached = true;
      el.addEventListener('pause', () => {
        if (!sessionActive || !elementOutputActive) return;
        el.play().catch(() => { switchToDirectOutput(); });
      });
    }
    el.play().then(() => {
      // Detección de elemento MUDO (iOS Safari reproduce "mudo" un srcObject de Web Audio): si el
      // reloj del elemento no avanza, marcarlo roto y quedarse con la directa + metadata.
      // El silencio de la directa se aplica SOLO cuando el reloj ha avanzado de verdad: así el
      // fallback de iOS no deja 2,5 s de silencio mientras se comprueba.
      const timeAtStart = el.currentTime;
      const deadline = ELEMENT_MUTE_CHECK_MS;
      let waited = 0;
      const poll = () => {
        if (!sessionActive) return;
        if (el.currentTime > timeAtStart + 0.05) {
          if (usaRutaUnicaPorElemento()) switchToElementOutput();
          return;
        }
        waited += ELEMENT_ADVANCE_POLL_MS;
        if (waited < deadline) { setTimeout(poll, ELEMENT_ADVANCE_POLL_MS); return; }
        elementBroken = true;
        switchToDirectOutput();
        try { el.pause(); } catch (_e) { /* noop */ }
      };
      setTimeout(poll, ELEMENT_ADVANCE_POLL_MS);
    }).catch(() => {
      // play() rechazado (autoplay): NUNCA dejar la salida directa silenciada.
      switchToDirectOutput();
    });
  }

  function disable() {
    if (!sessionActive) return;
    sessionActive = false;
    restoreDirectOutput();
    stopMetadataTimer();
    releaseScreenWakeLock();
    if (backgroundAudioElement) {
      try { backgroundAudioElement.pause(); } catch (_e) { /* noop */ }
    }
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.playbackState = 'none'; } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · disable'); /* noop */ }
    }
  }

  // ---------------------------------------------------------------------------
  // SOSTÉN CASI MUDO (2026-11-16, el móvil como altavoz envolvente: «deja de sonar si el móvil se suspende»).
  // ---------------------------------------------------------------------------
  // Lo mismo que hace la radio (render-ahead-probe.js, iniciarRadio): un <audio> que reproduce la mezcla a −68 dB.
  // El sistema lo ve sonar y no duerme la pestaña con la pantalla apagada, y lo que se oye sigue saliendo DIRECTO.
  // A diferencia de enable(), no desvía el sonido por el <audio>: un altavoz del sonido envolvente toca cada nota a
  // la hora del reloj común con getOutputTimestamp, y el reproductor añade 50-200 ms que nadie mide. Solo en móvil.
  // Llamar desde un gesto la primera vez; las siguientes (al volver a primer plano) reanudan si el sistema lo pausó.
  const GANANCIA_DEL_SOSTEN = 0.0004; // la de la radio: inaudible, pero el sistema lo cuenta como «sonando»
  let sostenCasiMudo = null;
  function sostenerCasiMudo(titulo) {
    const ctx = window.audioCtx;
    if (!esMovilReal() || !ctx || typeof ctx.createMediaStreamDestination !== 'function') return null;
    try {
      if (!sostenCasiMudo || sostenCasiMudo.contexto !== ctx) {
        const destino = ctx.createMediaStreamDestination();
        const ganancia = ctx.createGain();
        ganancia.gain.value = GANANCIA_DEL_SOSTEN;
        const salida = window.directMonitorGain || window.masterGain || null; // lo último antes de los altavoces
        if (salida) salida.connect(ganancia);
        ganancia.connect(destino);
        const elemento = document.createElement('audio');
        elemento.dataset.sostenCasiMudo = '';
        elemento.autoplay = true;
        elemento.playsInline = true;
        elemento.style.display = 'none';
        elemento.srcObject = destino.stream;
        (document.body || document.documentElement).appendChild(elemento);
        sostenCasiMudo = { contexto: ctx, elemento };
        if ('mediaSession' in navigator) {
          try {
            if (typeof window.MediaMetadata === 'function') navigator.mediaSession.metadata = new window.MediaMetadata({ title: titulo || 'Ravero', artist: 'Ravero' });
            navigator.mediaSession.setActionHandler('play', () => {
              window.AudioContextManager?.resumeAudioContextIfNeeded?.();
              if (sostenCasiMudo) sostenCasiMudo.elemento.play().catch(() => { /* reintenta el próximo gesto */ });
            });
          } catch (_e) { window.RedDeFallos?.anotar(_e, 'background-playback.js · sostenerCasiMudo'); /* la notificación es un extra */ }
        }
      }
      // Si el sistema lo pausó (una llamada, otra app que suena), se reintenta: al activar y al volver.
      if (sostenCasiMudo.elemento.paused) sostenCasiMudo.elemento.play().catch(() => { /* sin gesto: se reintenta al volver */ });
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      return sostenCasiMudo.elemento;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'sostener el sonido del móvil con la pantalla apagada');
      return null;
    }
  }

  window.BackgroundPlayback = { enable, disable, isActive, refreshNowPlaying, sostenerCasiMudo };
})();
