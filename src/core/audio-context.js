/**
 * ============================================================================
 *  NEON GRID MIXER - Audio Context Manager
 * ============================================================================
 *  Gestión centralizada del AudioContext y funciones auxiliares.
 *
 *  Responsabilidades:
 *  - Creación e inicialización del AudioContext
 *  - Gestión de estados (suspended/running)
 *  - Auto-suspend por inactividad
 *  - Warmup desde gestos de usuario
 *  - Health check básico del contexto
 * ============================================================================
 */

(function() {
  'use strict';

  // PARIDAD DEV↔DEPLOY: __NGM_REAL_MOBILE lo define el SHIM del build (deploy). En DEV (localhost)
  // no existía → todas las dietas/gates que miran esta señal estaban MUERTOS en dev y el "va fatal
  // en móvil" era IRREPRODUCIBLE localmente. Fallback por UA (mismo criterio que el shim, sin el
  // matiz táctil): en deploy el shim ya lo puso antes y este typeof no lo toca.
  if (typeof window.__NGM_REAL_MOBILE === 'undefined') {
    window.__NGM_REAL_MOBILE = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
  }

  // ============================================
  // CONSTANTES
  // ============================================

  const AUDIO_CTX_IDLE_SUSPEND_MS = 15000;

  // ============================================
  // ESTADO INTERNO
  // ============================================

  const AudioContextState = {
    audioCtx: null,
    autoSuspendTimerId: null,
    userInteracted: false,
    unlockInFlight: false,
    unlockBindingsAttached: false,
    onContextCreated: [], // Callbacks para cuando se crea el contexto
    onContextResumed: []  // Callbacks para cuando se resume el contexto
  };

  // ============================================
  // DETECCIÓN DE ENTORNO
  // ============================================

  function isMobileDevice() {
    // Usar la detección global si existe, o hacer la propia
    if (typeof IS_MOBILE_DEVICE !== 'undefined') {
      return IS_MOBILE_DEVICE;
    }
    return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
  }

  // FUENTE ÚNICA de "hardware débil": móvil O PC con pocos núcleos (≤4) o poca RAM (≤4 GB).
  // Un PC viejo no es "móvil" pero satura igual → el audio "se deja de oír enseguida". Estas
  // máquinas arrancan en modo lite (ver playback-start) y aligeran timers/análisis. La decisión
  // es determinista (no cambia en runtime), así que se cachea. Opt-out: window.FORCE_FULL_QUALITY=true.
  let lowEndDeviceCache = null;
  function isLowEndDevice() {
    if (window.FORCE_FULL_QUALITY === true) return false;
    if (lowEndDeviceCache !== null) return lowEndDeviceCache;
    const cores = Number(navigator.hardwareConcurrency);
    const memoryGb = Number(navigator.deviceMemory);
    lowEndDeviceCache = isMobileDevice()
      || window.__NGM_REAL_MOBILE === true   // móvil real bajo el disfraz del deploy (IS_MOBILE_DEVICE=false)
      || (cores > 0 && cores <= 4)
      || (memoryGb > 0 && memoryGb <= 4);
    return lowEndDeviceCache;
  }
  window.isLowEndDevice = isLowEndDevice;

  // Señal de MÓVIL REAL para los gates de CARGA del hilo de AUDIO (unísono del
  // supersaw, PWM por voz, caps de voces sostenidas). Distinta de
  // isConstrainedPerfDevice a propósito: estos gates cambian cuántos nodos DSP
  // rinde cada nota, y NO deben activarse en un PC de pocos núcleos (cambiaría el
  // sonido de escritorio); solo en teléfonos de verdad, donde eran la protección
  // original antes del disfraz (IS_MOBILE_DEVICE=false en producción → estas
  // protecciones llevaban semanas muertas: causa raíz del ax alto del badge).
  function isRealMobileAudioDevice() {
    return window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE === true);
  }
  window.isRealMobileAudioDevice = isRealMobileAudioDevice;

  // ============================================
  // FUNCIONES DE LATENCIA
  // ============================================

  /**
   * Determina el latencyHint óptimo según el dispositivo y perfil
   * @returns {string} 'interactive', 'balanced', o 'playback'
   */
  function getAudioContextLatencyHint() {
    const performanceProfile = typeof window.performanceProfile !== 'undefined'
      ? window.performanceProfile
      : 'balanced';

    // OJO DISFRAZ DEL DEPLOY: el build pone IS_MOBILE_DEVICE=false en producción → isMobileDevice()
    // devolvía false en un TELÉFONO REAL y caía a la rama de viewport ('balanced' = poco buffer =
    // XRUNS, "va fatal en móvil"). isRealMobileAudioDevice() ve el móvil de verdad (__NGM_REAL_MOBILE).
    if (isMobileDevice() || isRealMobileAudioDevice()) {
      // MÓVIL = 'playback' (buffer grande), MISMO motivo que desktop (ver abajo): el teléfono tiene
      // CPU justa y el contenido es denso; 'balanced' dejaba poco buffer → xruns = "lento, sucio,
      // crujidos" (síntoma reportado). Más colchón = stream estable; la latencia extra es
      // imperceptible para REPRODUCIR (no es instrumento en vivo). Opt-out: AUDIO_LOW_LATENCY=true
      // (vuelve a 'interactive' = baja latencia; úsalo SOLO si un Android enmudece con el buffer
      // profundo, ver [[mobile-silence-latencyhint-playback]]).
      return 'playback';
    }
    if (window.innerWidth < 700) return 'balanced';
    if (performanceProfile === 'ultra') return 'interactive';
    if (performanceProfile === 'eco') return 'playback';
    // DESKTOP por defecto 'playback' (era 'balanced'): el contenido es DENSO (drone +
    // atmósfera + capa psicoactiva + muchas voces/efectos) y 'balanced' dejaba poco
    // buffer → con la CPU del sistema cargada (otras pestañas) el stream sufría xruns
    // que "petardean en graves" y acaban dejándolo MUDO tras un rato (el grafo sigue
    // produciendo, pero el stream del sistema muere). 'playback' da más colchón = stream
    // estable; la latencia extra (~decenas de ms) es imperceptible para REPRODUCCIÓN
    // (no es un instrumento en vivo).
    // Y si este equipo ha tenido cortes y nadie toca en directo, más margen todavía (margen-de-salida.js).
    return window.MargenDeSalida?.paraElContexto() || 'playback';
  }

  // ============================================
  // CREACIÓN DEL AUDIO CONTEXT
  // ============================================

  /**
   * Crea una nueva instancia de AudioContext con configuración óptima
   * @returns {AudioContext} Nueva instancia de AudioContext
   * @throws {Error} Si AudioContext no está disponible
   */
  const BLOQUE_DE_AUDIO = 256;
  function createAudioContextInstance() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      throw new Error('audio_context_unavailable');
    }

    let resolvedLatencyHint = getAudioContextLatencyHint();
    // BUFFER EN SEGUNDOS (window.AUDIO_BUFFER_SEGUNDOS, 2026-09-30): 'playback' en Chrome/Linux da
    // solo ~21 ms de buffer; un número pide más (0,2 → ~171 ms). Más colchón contra cortes cuando
    // otros programas quitan CPU al hilo de audio, a cambio de latencia de salida.
    const bufferPedido = Number(window.AUDIO_BUFFER_SEGUNDOS);
    if (Number.isFinite(bufferPedido) && bufferPedido > 0) resolvedLatencyHint = Math.min(0.5, bufferPedido);
    // Android: si un dispositivo concreto se queda mudo con 'playback', se puede
    // forzar baja latencia con window.AUDIO_LOW_LATENCY=true antes de crear el contexto.
    // Por defecto no forzamos 'interactive': en móviles modestos reduce el buffer y se
    // traduce en underruns audibles (audio sucio, lento o entrecortado).
    const options = { latencyHint: resolvedLatencyHint };
    // BLOQUES MÁS GRANDES, MISMO SONIDO (2026-12-23): buena parte del gasto del hilo de audio era ir de nodo en nodo cada
    // 128 muestras. Medido en directo con la misma canción: órbita 52 → 45 % de un núcleo, hardtechno + metal 47 → 42.
    // Con 512 sería 41 y 38, pero cada eco realimentado tarda un bloque de más por vuelta (ver lazo-corto.js) y los
    // largos se irían del pulso. Un navegador que no conozca la opción la ignora. Móvil real: sin medir, como estaba.
    if (!isRealMobileAudioDevice()) options.renderSizeHint = BLOQUE_DE_AUDIO;
    // FRECUENCIA DE MUESTREO FORZADA (window.AUDIO_FORCE_SAMPLE_RATE, ?sr= en el
    // deploy): la palanca más potente para hardware débil — a 24000 Hz TODO el DSP
    // del grafo cuesta la mitad (decodeAudioData re-muestrea los samples solo). En
    // un altavoz de móvil el recorte >12 kHz es casi inaudible. Solo bajo demanda.
    let forcedSampleRate = Number(window.AUDIO_FORCE_SAMPLE_RATE);
    // Nivel 2 del gobernador adaptativo (audio-adaptive-governor.js): el dispositivo
    // se calibró como incapaz de renderizar el grafo a tasa completa → 24 kHz.
    // SOLO en viewport móvil: en escritorio el tier guardado era un falso positivo
    // del gobernador v1 y se ignora (el governor/lite lo limpian).
    if (!Number.isFinite(forcedSampleRate)) {
      try {
        // Real-device (UA, estable) OR viewport: el viewport puede dar false al arrancar
        // y descartar el 24 kHz calibrado del tier 2 (ver audio-engine-lite.js).
        const esMovil = window.__NGM_REAL_MOBILE === true
          || (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
        if (esMovil && (Number(localStorage.getItem('NGM_AUDIO_TIER')) || 0) >= 2) forcedSampleRate = 24000;
      } catch (_e) { /* noop */ }
    }
    if (Number.isFinite(forcedSampleRate)) {
      options.sampleRate = Math.max(22050, Math.min(96000, forcedSampleRate));
    }

    try {
      const contexto = new AudioContextClass(options);
      window.LazoCorto?.preparar(contexto);
      return contexto;
    } catch (error) {
      console.warn('[AudioContext] Creación con latencyHint falló, usando fallback:', error.message);
      return new AudioContextClass();
    }
  }

  /**
   * Obtiene el AudioContext actual, creándolo si no existe
   * @param {boolean} createIfMissing - Si true, crea el contexto si no existe
   * @returns {AudioContext|null} El AudioContext o null
   */
  function getAudioContext(createIfMissing = false) {
    if (AudioContextState.audioCtx) {
      return AudioContextState.audioCtx;
    }

    // Compatibilidad con la variable global legacy
    if (typeof audioCtx !== 'undefined' && audioCtx) {
      AudioContextState.audioCtx = audioCtx;
      return audioCtx;
    }

    if (createIfMissing) {
      AudioContextState.audioCtx = createAudioContextInstance();
      notifyContextCreated();
      return AudioContextState.audioCtx;
    }

    return null;
  }

  /**
   * Establece el AudioContext (para compatibilidad con código legacy)
   * @param {AudioContext} ctx - El AudioContext a usar
   */
  function setAudioContext(ctx) {
    AudioContextState.audioCtx = ctx;
    if (ctx) {
      notifyContextCreated();
    }
  }

  // ============================================
  // GESTIÓN DE ESTADOS
  // ============================================

  /**
   * Verifica si el AudioContext está en un estado utilizable
   * @returns {boolean} True si el contexto está listo para usar
   */
  function isAudioContextReady() {
    const ctx = getAudioContext();
    return ctx && ctx.state === 'running';
  }

  /**
   * Obtiene el estado actual del AudioContext
   * @returns {string} 'running', 'suspended', 'closed', o 'none'
   */
  function getAudioContextState() {
    const ctx = getAudioContext();
    return ctx ? ctx.state : 'none';
  }

  /**
   * Resume el AudioContext si está suspendido
   * @returns {Promise<boolean>} True si se resumió correctamente
   */
  async function resumeAudioContext() {
    const ctx = getAudioContext();
    if (!ctx) return false;

    cancelIdleSuspendTimer();

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
        notifyContextResumed();
        return true;
      } catch (error) {
        console.debug('[AudioContext] Resume falló:', error.message);
        return false;
      }
    }

    return ctx.state === 'running';
  }

  /**
   * Suspende el AudioContext manualmente
   * @returns {Promise<boolean>} True si se suspendió correctamente
   */
  async function suspendAudioContext() {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return false;

    try {
      await ctx.suspend();
      return true;
    } catch (error) {
      console.debug('[AudioContext] Suspend falló:', error.message);
      return false;
    }
  }

  // ============================================
  // AUTO-SUSPEND POR INACTIVIDAD
  // ============================================

  function cancelIdleSuspendTimer() {
    if (AudioContextState.autoSuspendTimerId) {
      // Usar TimerRegistry si está disponible
      if (typeof TimerRegistry !== 'undefined') {
        TimerRegistry.clear(AudioContextState.autoSuspendTimerId);
      } else {
        clearTimeout(AudioContextState.autoSuspendTimerId);
      }
      AudioContextState.autoSuspendTimerId = null;
    }
  }

  /**
   * Verifica si hay actividad que requiere mantener el AudioContext activo
   * @returns {boolean} True si debe mantenerse activo
   */
  function shouldKeepAudioContextAwake() {
    const ctx = getAudioContext();
    if (!ctx) return false;

    // Verificar estado global si existe
    if (typeof state !== 'undefined') {
      if (state.playing) return true;
      if (state.isRecording) return true;
    }

    // Verificar otros indicadores de actividad
    if (typeof songImportPlaying !== 'undefined' && songImportPlaying) return true;
    if (typeof songSynthEnabled !== 'undefined' && songSynthEnabled && typeof songSynthOscillator !== 'undefined' && songSynthOscillator) return true;
    if (typeof instrumentMicRecording !== 'undefined' && instrumentMicRecording) return true;
    if (typeof thereminState !== 'undefined' && thereminState?.active) return true;
    if (typeof sawBladeState !== 'undefined' && sawBladeState?.active) return true;
    if (typeof sonifyHardMuted !== 'undefined' && (!sonifyHardMuted || (typeof sonifyDroneOsc !== 'undefined' && sonifyDroneOsc))) return true;

    // Modo coche (background-playback): el <audio> de MediaSession consume el
    // stream del máster — suspender el contexto lo mataría y desaparecería la
    // notificación multimedia (y con ella los controles del volante/bloqueo).
    if (window.BackgroundPlayback?.isActive?.()) return true;

    // MANDO CON MÓVILES (2026-10-02, «a veces puedo usar el mando sin darle al play y otras no»):
    // con la canción parada el contexto se suspendía a los 15 s, y despertarlo desde un toque del
    // móvil depende de que Chrome lo deje (un clic previo en la pestaña) y llega tarde para el
    // primer golpe. Con algún móvil conectado se queda despierto: pads, voces, grabaciones y
    // plato suenan siempre, y la canción entra cuando se le da al play.
    if (window.MandoMovil && typeof window.MandoMovil.mandos === 'function' && window.MandoMovil.mandos() > 0) return true;

    return false;
  }

  /**
   * Programa la suspensión automática por inactividad
   */
  function scheduleIdleSuspend() {
    cancelIdleSuspendTimer();

    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    if (shouldKeepAudioContextAwake()) return;

    const setTimer = typeof TimerRegistry !== 'undefined'
      ? (fn, ms) => TimerRegistry.setTimeout(fn, ms, 'audio')
      : setTimeout;

    AudioContextState.autoSuspendTimerId = setTimer(() => {
      AudioContextState.autoSuspendTimerId = null;

      const currentCtx = getAudioContext();
      if (!currentCtx || currentCtx.state !== 'running') return;
      if (shouldKeepAudioContextAwake()) return;

      currentCtx.suspend().catch((error) => {
        console.debug('[AudioContext] Auto-suspend falló:', error.message);
      });
    }, AUDIO_CTX_IDLE_SUSPEND_MS);
  }

  /**
   * Resume el AudioContext si es necesario y resetea el timer de inactividad
   */
  function resumeAudioContextIfNeeded() {
    cancelIdleSuspendTimer();
    resumeAudioContext();
  }

  // ============================================
  // WARMUP DESDE GESTO DE USUARIO
  // ============================================

  /**
   * Inicializa/resume el AudioContext desde un gesto de usuario
   * Necesario para cumplir con las políticas de autoplay de los navegadores
   */
  function warmupFromUserGesture() {
    if (AudioContextState.unlockInFlight) return;

    AudioContextState.userInteracted = true;
    AudioContextState.unlockInFlight = true;

    const warmupStart = performance.now();
    const wasNew = !getAudioContext();

    // Si hay una función global createAudioGraph, usarla
    if (!getAudioContext() && typeof createAudioGraph === 'function') {
      createAudioGraph();
      console.log(`[AudioContext] AudioGraph creado en ${(performance.now() - warmupStart).toFixed(1)}ms`);
    } else if (!getAudioContext()) {
      // Crear contexto básico si no hay createAudioGraph
      const ctx = createAudioContextInstance();
      setAudioContext(ctx);
    }

    const ctx = getAudioContext();
    if (ctx?.state === 'suspended') {
      ctx.resume().then(() => {
        console.log(`[AudioContext] Resumed en ${(performance.now() - warmupStart).toFixed(1)}ms`);
        notifyContextResumed();
      }).catch((error) => {
        console.debug('[AudioContext] Resume desde warmup falló:', error.message);
      });
    }

    // Inicializar visualizer si existe y es un contexto nuevo
    if (wasNew && typeof initVisualizer === 'function') {
      try {
        initVisualizer();
      } catch (error) {
        console.warn('[AudioContext] Error al inicializar visualizer:', error.message);
      }
    }

    // Limpiar flag de unlock
    setTimeout(() => {
      AudioContextState.unlockInFlight = false;
    }, 0);
  }

  /**
   * Adjunta los event listeners para desbloquear el AudioContext
   */
  function attachUnlockBindings() {
    if (AudioContextState.unlockBindingsAttached) return;

    const unlock = () => warmupFromUserGesture();
    // iOS Safari: varios eventos pueden ser requeridos para autoplay policy.
    // touchend + click son los mas fiables; pointerdown/keydown cubren desktop.
    // touchstart se evita (puede disparar antes de que el usuario confirme tap).
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    document.addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('touchend', unlock, { capture: true, passive: true });
    document.addEventListener('click', unlock, { capture: true });

    AudioContextState.unlockBindingsAttached = true;
  }

  // ============================================
  // CALLBACKS Y EVENTOS
  // ============================================

  function notifyContextCreated() {
    AudioContextState.onContextCreated.forEach(callback => {
      try {
        callback(getAudioContext());
      } catch (error) {
        console.warn('[AudioContext] Error en callback onContextCreated:', error);
      }
    });
  }

  function notifyContextResumed() {
    AudioContextState.onContextResumed.forEach(callback => {
      try {
        callback(getAudioContext());
      } catch (error) {
        console.warn('[AudioContext] Error en callback onContextResumed:', error);
      }
    });
  }

  /**
   * Registra un callback para cuando se crea el AudioContext
   * @param {Function} callback - Función a llamar con el contexto
   */
  function onContextCreated(callback) {
    if (typeof callback === 'function') {
      AudioContextState.onContextCreated.push(callback);
      // Si ya existe, llamar inmediatamente
      if (getAudioContext()) {
        callback(getAudioContext());
      }
    }
  }

  /**
   * Registra un callback para cuando se resume el AudioContext
   * @param {Function} callback - Función a llamar con el contexto
   */
  function onContextResumed(callback) {
    if (typeof callback === 'function') {
      AudioContextState.onContextResumed.push(callback);
    }
  }

  // ============================================
  // UTILIDADES
  // ============================================

  /**
   * Obtiene el sample rate para exportación offline
   * @returns {number} Sample rate entre 44100 y 96000
   */
  function getOfflineExportSampleRate() {
    const ctx = getAudioContext();
    const preferred = Number(ctx?.sampleRate || 48000);
    return Math.max(44100, Math.min(96000, Math.round(preferred)));
  }

  /**
   * Obtiene información de diagnóstico del AudioContext
   * @returns {Object} Información del contexto
   */
  function getAudioContextInfo() {
    const ctx = getAudioContext();
    if (!ctx) {
      return { available: false };
    }

    return {
      available: true,
      state: ctx.state,
      sampleRate: ctx.sampleRate,
      baseLatency: ctx.baseLatency || 'N/A',
      outputLatency: ctx.outputLatency || 'N/A',
      currentTime: ctx.currentTime,
      destination: {
        maxChannelCount: ctx.destination.maxChannelCount,
        numberOfInputs: ctx.destination.numberOfInputs,
        numberOfOutputs: ctx.destination.numberOfOutputs
      }
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const AudioContextManager = {
    // Creación y obtención
    createAudioContextInstance,
    getAudioContext,
    setAudioContext,

    // Estado
    isAudioContextReady,
    getAudioContextState,

    // Control
    resumeAudioContext,
    suspendAudioContext,

    // Auto-suspend
    scheduleIdleSuspend,
    resumeAudioContextIfNeeded,
    shouldKeepAudioContextAwake,

    // Warmup
    warmupFromUserGesture,
    attachUnlockBindings,

    // Callbacks
    onContextCreated,
    onContextResumed,

    // Utilidades
    getAudioContextLatencyHint,
    getOfflineExportSampleRate,
    getAudioContextInfo,

    // Constantes
    IDLE_SUSPEND_MS: AUDIO_CTX_IDLE_SUSPEND_MS
  };

  // Exportación dual: window y module
  window.AudioContextManager = AudioContextManager;

  // RESCATE del stream: si tras un rato el audio petardea o enmudece (el stream del
  // sistema murió aunque el grafo siga produciendo), esto lo revive sin recargar.
  // El suspend→resume fuerza al navegador a recrear el stream de salida.
  window.revivirAudio = function revivirAudio() {
    const ctx = getAudioContext() || window.audioCtx || (window.state && window.state.audioContext);
    if (!ctx) return false;
    try {
      ctx.suspend().then(() => ctx.resume()).catch(() => {});
    } catch (error) {
      console.debug('[AudioContext] revivirAudio falló:', error.message);
      return false;
    }
    return true;
  };

  // ============================================
  // WATCHDOG ANTI-ZOMBIE (auto-revive)
  // ============================================
  //
  // Síntoma que ataca: tras un rato de uso el AudioContext queda "zombie" — su
  // estado sigue siendo 'running' y el grafo PRODUCE señal (medido peak >0 en
  // masterOutputGain), pero el stream del sistema operativo murió y NO sale al
  // altavoz. Antes la única cura era recargar (Ctrl+Shift+R). Ver memoria
  // `audiocontext-zombie-output`.
  //
  // Señal de detección: el reloj de audio (`ctx.currentTime`) lo avanza el callback
  // de renderizado de la tarjeta. Si ese stream muere, `currentTime` se CONGELA aun
  // con `state === 'running'`. Por tanto: transporte activo + estado running +
  // currentTime que no avanza = zombie. El umbral es DELIBERADAMENTE conservador
  // (3 ticks congelados ≈ 6 s + cooldown) para no revivir nunca sobre audio sano
  // (un revive innecesario provoca un microcorte).

  const AUDIO_WATCHDOG_INTERVAL_MS = 2000;
  // currentTime debería avanzar ~2 s entre ticks; con <25% (0.5 s) lo damos por congelado.
  const AUDIO_WATCHDOG_MIN_ADVANCE_S = (AUDIO_WATCHDOG_INTERVAL_MS / 1000) * 0.25;
  const AUDIO_WATCHDOG_FROZEN_TICKS = 3;     // ticks congelados consecutivos antes de actuar
  const AUDIO_WATCHDOG_REVIVE_COOLDOWN_MS = 15000; // no revivir más de una vez cada 15 s

  const AudioWatchdog = {
    timerId: null,
    lastObservedCurrentTime: -1,
    frozenTickStreak: 0,
    lastRevivalWallClock: 0,
    revivalCount: 0
  };

  function isTransportActiveForWatchdog() {
    if (typeof state !== 'undefined' && state) {
      if (state.playing) return true;
      if (state.isRecording) return true;
    }
    if (typeof songImportPlaying !== 'undefined' && songImportPlaying) return true;
    return false;
  }

  function resetAudioWatchdogStreak() {
    AudioWatchdog.lastObservedCurrentTime = -1;
    AudioWatchdog.frozenTickStreak = 0;
  }

  function audioWatchdogTick() {

    const ctx = getAudioContext();
    if (!ctx) { resetAudioWatchdogStreak(); return; }

    // Modo coche: con background-playback activo un 'suspended' NO es legítimo
    // (el SO nos suspendió pese al <audio> de MediaSession — visto en algunos
    // Android al matar el proceso de media). Reintentar resume con el mismo
    // cooldown que el revive para no martillear al navegador.
    if (ctx.state === 'suspended'
      && isTransportActiveForWatchdog()
      && window.BackgroundPlayback?.isActive?.()) {
      const wallClockNow = performance.now();
      if (wallClockNow - AudioWatchdog.lastRevivalWallClock > AUDIO_WATCHDOG_REVIVE_COOLDOWN_MS) {
        AudioWatchdog.lastRevivalWallClock = wallClockNow;
        ctx.resume().catch(() => { /* sin gesto disponible: lo reintentará el próximo tick */ });
      }
      resetAudioWatchdogStreak();
      return;
    }

    // Solo vigilamos cuando DEBERÍA estar saliendo audio: estado running + transporte
    // activo. Un estado 'suspended' (p. ej. durante el propio revive) no es zombie.
    if (ctx.state !== 'running' || !isTransportActiveForWatchdog()) {
      resetAudioWatchdogStreak();
      return;
    }

    const currentTime = ctx.currentTime;
    if (AudioWatchdog.lastObservedCurrentTime < 0) {
      AudioWatchdog.lastObservedCurrentTime = currentTime;
      AudioWatchdog.frozenTickStreak = 0;
      return;
    }

    const advancedSeconds = currentTime - AudioWatchdog.lastObservedCurrentTime;
    AudioWatchdog.lastObservedCurrentTime = currentTime;

    if (advancedSeconds < AUDIO_WATCHDOG_MIN_ADVANCE_S) {
      AudioWatchdog.frozenTickStreak++;
    } else {
      AudioWatchdog.frozenTickStreak = 0;
    }

    if (AudioWatchdog.frozenTickStreak >= AUDIO_WATCHDOG_FROZEN_TICKS) {
      const wallClockNow = performance.now();
      if (wallClockNow - AudioWatchdog.lastRevivalWallClock > AUDIO_WATCHDOG_REVIVE_COOLDOWN_MS) {
        AudioWatchdog.lastRevivalWallClock = wallClockNow;
        AudioWatchdog.revivalCount++;
        console.warn(
          `[AudioWatchdog] AudioContext zombie detectado (currentTime congelado ${AudioWatchdog.frozenTickStreak} ticks ≈ ` +
          `${(AudioWatchdog.frozenTickStreak * AUDIO_WATCHDOG_INTERVAL_MS / 1000).toFixed(0)}s); revivendo el stream (revive #${AudioWatchdog.revivalCount})…`
        );
        window.revivirAudio();
      }
      // Reset tras detectar: el suspend→resume pondrá el ctx en 'suspended' un instante,
      // y la próxima medición de currentTime parte limpia.
      resetAudioWatchdogStreak();
    }
  }

  function startAudioWatchdog() {
    if (AudioWatchdog.timerId !== null) return;
    const startTimer = (typeof TimerRegistry !== 'undefined' && TimerRegistry.setInterval)
      ? (fn, ms) => TimerRegistry.setInterval(fn, ms, 'audio')
      : (fn, ms) => window.setInterval(fn, ms);
    AudioWatchdog.timerId = startTimer(audioWatchdogTick, AUDIO_WATCHDOG_INTERVAL_MS);
    console.log('[AudioWatchdog] Vigilancia anti-zombie activa (revive automático del stream).');
  }

  // Exponer estado/control para diagnóstico manual.
  window.AudioWatchdog = AudioWatchdog;
  window.startAudioWatchdog = startAudioWatchdog;

  // Arrancar en cuanto exista contexto (y al cargar, por si ya existía).
  onContextCreated(() => startAudioWatchdog());
  startAudioWatchdog();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioContextManager;
  }

  // Log de inicialización
  console.log('[AudioContextManager] Módulo cargado');

})();
