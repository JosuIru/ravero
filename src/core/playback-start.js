/**
 * AUTO-MIGRATED: start (Fase 3)
 */
(function() {
  'use strict';

  // Y la INTRO de esa canción vuelve a ser intro (2026-11-03): la marca de «intro ya arrancada»
  // se queda con la misma clave género|0 tras parar y volver a dar, así que los faders no
  // bajaban a sus niveles de intro y arrancaban desde donde se paró. La intro apoteósica
  // tampoco se rearmaba (solo lo hacía activar el AutoDJ).
  function rearmarLaIntroDeLaCancion() {
    if (!state.autoComposerEnabled) return;
    delete state.__introArrancadaEnCancion;
    state.__compasCeroPreparado = false;   // el compás 0 se vuelve a componer (run-sequencer-step.js)
    if (typeof window.armarIntroApoteosica === 'function') {
      try { window.armarIntroApoteosica(); } catch (error) { window.RedDeFallos?.avisar(error, 'armarIntroApoteosica'); }
    }
  }

  function start(options = {}) {
    const startTimestamp = performance.now();
    const source = String(options.source || "manual");
    const shouldSync = options.sync !== false;
    warmupAudioFromUserGesture();
    audioUserInteracted = true;
    if (!audioCtx) {
      perfLog("Play"," Creando AudioGraph (no warmup previo)...");
      createAudioGraph();
      attachChannelControls();
      perfLog("Play",` AudioGraph creado en ${(performance.now() - startTimestamp).toFixed(1)}ms`);
    } else {
      perfLog("Play"," AudioGraph already existed (warmup OK)");
    }
    if (audioCtx && audioCtx.state !== "running") {
      audioCtx.resume().catch(() => {});
    }
    // HARDWARE DÉBIL = móvil O PC con pocos núcleos / poca RAM. En un PC VIEJO (no-móvil) el
    // arranque "recuperaba calidad" a 'balanced' → a plena carga (30 nodos de máster + voces +
    // capas) el stream SE SATURA y "se deja de oír enseguida". Ahora el hardware débil se trata
    // como móvil: arranca y SE QUEDA en 'eco' (timing relajado + buffer grande), no recupera
    // calidad. Opt-out: window.FORCE_FULL_QUALITY = true. Expuesto para otras optimizaciones.
    const lowEndDevice = typeof window.isLowEndDevice === "function"
      ? window.isLowEndDevice()
      : IS_MOBILE_DEVICE; // fallback si audio-context aún no cargó
    window.IS_LOW_END_DEVICE = lowEndDevice;
    // En hardware POTENTE, recuperar calidad al arrancar salvo modo CPU manual.
    if (!lowEndDevice && performanceManualMode !== "cpu") {
      if (performanceProfile === "eco") setPerformanceProfile("balanced", { refresh: false });
      if (audioTimingMode === "eco") setAudioTimingMode("auto");
    }
    if (AUTO_DJ_STABLE_RUNTIME) {
      state.lookAheadMs = Math.max(Number(state.lookAheadMs) || 25, 34);
      // Colchón de scheduling ampliado (160→300ms): el reloj corre en el hilo
      // principal (setInterval), así que un bloqueo por scroll o pausa de GC mayor
      // que el colchón dejaba el audio sin programar → corte. 300ms absorbe esos
      // bloqueos cortos a cambio de algo de latencia (imperceptible en AutoDJ).
      state.scheduleAhead = Math.max(Number(state.scheduleAhead) || 0.12, 0.30);
      // El colchon de scheduling se mantiene SIEMPRE (anti-cortes). El perfil 'eco'
      // se fuerza en HARDWARE DÉBIL (móvil o PC viejo); en hardware potente se respeta
      // 'balanced' para que el runtime-policy permita la variedad (hooks/themes/transiciones).
      if (lowEndDevice && performanceProfile !== "eco") setPerformanceProfile("eco", { refresh: false });
      // En HARDWARE POTENTE, descongelar el lock de sonido también aquí (no solo al activar el
      // AutoDJ): si la sesión arranca con el AutoDJ ya activo, stableSoundLock seguía
      // 'true' y CONGELABA el instrumento → todos los géneros sonaban con el mismo banco
      // (falta de definición por género). En hardware débil se mantiene congelado (anti-cortes).
      if (!lowEndDevice) {
        state.autoComposerStableSoundLock = false;
        state.autoComposerUltraStableMode = false;
      }
    }
    resumeAudioContextIfNeeded();
    applyMobileCleanGainStaging();
    // Evita "silencio" por mutes persistidos de sesiones previas.
    ensureKeyboardAudibleRouting();
    ensureDrumsAudibleRouting(true);
    // FIX movil: garantizar que haya patterns drum antes de arrancar. Si el
    // AutoDJ esta ON pero state.patterns.kick vacio, shouldTrackPlay retorna
    // false para todos los drums → silencio. Fuerza seed con AutoDJ.
    if (state.autoComposerEnabled && typeof ensureAutoDjDrumSeed === "function") {
      ensureAutoDjDrumSeed(false);
    }
    transportHardMuted = false;
    updateBusRouting();
    updateCueRouting();
    // LA COLA VIEJA NO SUENA SOBRE EL ARRANQUE (2026-11-01): el planificador adelanta hasta 1,2 s de notas y Stop no
    // puede retirarlas, solo bajar los buses. Un Play rápido los reabría y lo que quedaba de la canción anterior
    // sonaba encima de la nueva. El máster sigue cerrado hasta que pasen, y el arranque espera lo mismo.
    const TOPE_DE_ESPERA_DE_LA_COLA_S = 1.5;
    const finDeLaColaVieja = audioCtx
      ? Math.min(Number(state.__colaProgramadaHasta) || 0, audioCtx.currentTime + TOPE_DE_ESPERA_DE_LA_COLA_S) : 0;
    if (masterBus) {
      // Ley POST: masterBus vuelve a la REFERENCIA (1.0, la calibración del máster);
      // el volumen del usuario va al nodo post-limitador por el helper único.
      const targetMaster = Math.max(0, Math.min(1.5, Number(document.getElementById("masterVol")?.value ?? state.masterVol ?? 1)));
      masterBus.gain.setTargetAtTime(1, Math.max(audioCtx.currentTime, finDeLaColaVieja), 0.02);
        if (typeof window.applyMasterUserVolume === "function") window.applyMasterUserVolume(targetMaster);
    }
    if (masterOutputGain) {
      masterOutputGain.gain.setTargetAtTime(1, audioCtx.currentTime, 0.02);
    }
    if (masterStereoOutGain) {
      masterStereoOutGain.gain.setTargetAtTime(state.masterMonoCheck ? 0 : 1, audioCtx.currentTime, 0.02);
    }
    if (masterMonoOutGain) {
      masterMonoOutGain.gain.setTargetAtTime(state.masterMonoCheck ? 1 : 0, audioCtx.currentTime, 0.02);
    }
    // Por getBusPlaybackMultiplier para aplicar el loudnessComp por género también al
    // arrancar el transporte (antes este setter eludía la compensación → arabic salía
    // bajo al dar Play). Fallback a busLevels si la función no está disponible.
    const _busMul = typeof window.getBusPlaybackMultiplier === "function" ? window.getBusPlaybackMultiplier : null;
    if (drumsBus) drumsBus.gain.setTargetAtTime(_busMul ? _busMul("drums") : Number(state.busLevels?.drums ?? 1), audioCtx.currentTime, 0.02);
    if (musicBus) musicBus.gain.setTargetAtTime(_busMul ? _busMul("music") : Number(state.busLevels?.music ?? 1), audioCtx.currentTime, 0.02);
    if (instrumentBus) instrumentBus.gain.setTargetAtTime(Number(state.instrumentVol ?? 0.7), audioCtx.currentTime, 0.02);
    applyAutoDjSoftClipSettings();   // el trim de reposo lo decide el soft-clip: aquí un 1 lo pisaba en cada Play
    safetyTrimClipStrikeCount = 0;
    safetyTrimRecoveryCount = 0;
    schedulerResyncStrikeCount = 0;
    applyMasterPanelOutputState({ transportActive: true, timeConstant: 0.02 });
    // Restore effect tails/mixes that may be muted by Stop hard-cut.
    if (delayWet) {
      const mix = Number(document.getElementById("delayMix")?.value ?? 0.18);
      delayWet.gain.setTargetAtTime(mix, audioCtx.currentTime, 0.02);
    }
    if (fxDelayFeedback) fxDelayFeedback.gain.setTargetAtTime(0.32, audioCtx.currentTime, 0.03);
    setReturnLevels(state.returnDelayLevel, state.returnReverbLevel);
    setInstrumentDisperse(state.instrumentDisperse);
    if (!sonifyPaused && !sonifyHardMuted) setSonifyInstrumentMute(false);
    if (visualizerAutoPausedByTransport && globalThis.visualizerState && typeof globalThis.visualizerState === "object") {
      setVisualizerPaused(false);
      visualizerAutoPausedByTransport = false;
    }
    meterIdleDrawn = false;
    meterUiLastSignature = "";
    ensureGuideChallengeTimer();
    // Evitar carga pesada de bancos durante Play: genera picos y resync en móvil/escritorio.
    if (state.instrumentPreset === "mic-sample" && state.instrumentSamplerBank !== "none" && !instrumentSampleBuffer) {
      updateInstrumentMicStatus("Sampler de micro: banco pendiente (se cargará al usar el instrumento).");
    }
    if (state.playing) return;
    lastTransportStartSource = source;
    console.log(
      `[Play] Inicio de reproducción (tiempo desde click: ${(performance.now() - startTimestamp).toFixed(1)}ms, source: ${source})`
    );
  
    state.autoComposerTempoRampActive = false;
    state.autoComposerTempoLastSentBpm = Math.max((window.rangoTempoDelGenero?.suelo?.() || 60), Math.min((window.rangoTempoDelGenero?.techo?.() || 200), Number(state.bpm) || 120));
    autoComposerMobileBpmLockBars = 0;
    // IMPORTANTE: Resetear flag al iniciar reproducción con AutoDJ
    if (state.autoComposerEnabled) {
      if (patternsExplicitlyCleared) {
        patternsExplicitlyCleared = false;
        console.log(`[Play] Flag patternsExplicitlyCleared reseteado al iniciar con AutoDJ`);
      }
      ensureAutoDjDrumSeed(false);
    }
    state.playing = true;
    state.playbackStartedAtMs = performance.now();   // lo lee _globalDecodeLimit (arranque limpio: decodes de uno en uno 20 s)
    if (typeof window.syncTransportButtons === 'function') window.syncTransportButtons(true);
    lastTransportAbsoluteTick = -1;
    lastTransportStartAtMs = performance.now();
    // Móvil REAL incluido (el disfraz deja IS_MOBILE_DEVICE=false): sin esto la ventana
    // de estabilización del arranque era 0 en el teléfono y ni el throttle de pasos ni
    // el salto de warmup protegían justo la ráfaga inicial (auditoría 07-15).
    mobilePlayStabilizeUntilMs = (IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true)
      ? Date.now() + MOBILE_PLAY_STABILIZATION_MS : 0;
  
    // Ocultar welcome panel al reproducir
    if (typeof updateWelcomeVisibility === 'function') updateWelcomeVisibility();
  
    // Usar API pública del hub para mantener estado interno consistente
    if (!AUTO_DJ_STABLE_RUNTIME && typeof ArrangementHub !== "undefined" && typeof ArrangementHub.play === "function") {
      ArrangementHub.play();
    }
    setPerformanceMonitorRafActive(!document.hidden);
    // Desactivar hover, tooltips y visualizador durante reproducción para ahorrar recursos
    document.body.classList.add("playing-mode");
    document.body.classList.remove("hover-assist");
    disableNativeTooltips();
    // Pausar visualizador para ahorrar CPU
    if (typeof visualizerState !== "undefined" && visualizerState?.running) {
      visualizerAutoPausedByTransport = true;
      if (typeof stopVisualizerLoop === "function") stopVisualizerLoop();
    }
    restartPerformanceMonitorTimer();
    state.step = 0;
    state.playbackStepCounter = 0;
    state.autoComposerTransportAbsoluteStep = 0;
    // PLAY EMPIEZA LA CANCIÓN EN LOS DOS RELOJES (2026-11-01). Aquí vuelven a 0 los pasos, y con ellos el reloj
    // macro; el de run-bar cuenta aparte (compases desde el cambio de género) y seguía por donde iba: tras parar
    // en el compás 50 de 64, la fase decía intro y la canción se cerraba 14 compases después. Poner a 0 ese
    // contador mete a run-bar por su camino de replante, el mismo del cambio de género, que además limpia el
    // ritardando y el tacet que hubieran quedado a medias.
    state.autoComposerSongStartStep = 0;
    state.autoComposerBarsSinceGenreChange = 0;
    rearmarLaIntroDeLaCancion();
    state.reactorBarsSinceEvolve = 0;
    clearTransportTimer();
    clearPendingTransportStartRetry();
    transportStartRetryCount = 0;
    // Lead-in de arranque: deja pasar el pico de CPU del arranque (construir el
    // grafo, generar el primer clip, lanzar la carga de bancos) en silencio antes
    // del primer compás. Si el transport worklet aún no está listo, el transporte
    // arranca con el fallback setInterval (hilo principal), que durante ese pico
    // programa los steps tarde → el primer clip chasquea y luego se estabiliza al
    // migrar al worklet. Con margen suficiente el worklet carga y el pico pasa
    // antes de que suene nada. Coste: la música empieza ~0.35 s más tarde (imperceptible).
    const startupLeadIn = transportWorkletReady
      ? (AUTO_DJ_STABLE_RUNTIME ? 0.12 : 0.01)
      // 0,35 → 0,5 en escritorio (2026-10-26, «las intros se ralentizan y se atascan al cargar»): medido con CPU ×2,
      // los primeros disparos y el mantenimiento del primer compás tardan 100-430 ms y el margen de 0,3 s no alcanza.
      : (IS_MOBILE_DEVICE ? 0.5 : 0.5);
    const startAt = Math.max(audioCtx.currentTime + startupLeadIn, finDeLaColaVieja);
    state.__colaProgramadaHasta = 0;
    armTransportStart(startAt);
    // Diagnóstico de transport
    console.log(`[Transport] Modo: ${transportWorkletReady ? 'WORKLET (óptimo)' : 'FALLBACK setInterval'}, lookAhead: ${state.lookAheadMs}ms${AUTO_DJ_STABLE_RUNTIME ? " · stable-runtime" : ""}`);
    updateStatusStrip();
    refreshTutorialStepGate();
    refreshWorkspacePanelControls();
    if (shouldSync) postLiveSyncMessage("transport-start", { source });
  }

  window.start = start;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] start cargado');
})();
