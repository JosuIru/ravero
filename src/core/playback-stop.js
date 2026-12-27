/**
 * AUTO-MIGRATED: stop (Fase 3)
 */
(function() {
  'use strict';

  function stop(options = {}) {
    const source = String(options.source || "manual");
    const shouldSync = options.sync !== false;
    if (instrumentSamplerLoadForPlayPromise) instrumentSamplerLoadForPlayAbort = true;
    if (tortureModeTimerId) stopTortureMode("stop transport");
    if (state.playing) {
      console.log(`[Stop] Transporte detenido (source: ${source}, last-start: ${lastTransportStartSource})`);
      // Hasta aquí hay notas ya entregadas al audio y no se pueden retirar: Play espera a que pasen.
      state.__colaProgramadaHasta = Number(state.nextNoteTime) || 0;
    }
    state.playing = false;
    // El theremin y el sawblade son osciladores CONTINUOS con la envolvente programada por
    // adelantado: si no se cancela lo pendiente, siguen sonando después del stop.
    if (typeof window.silenciarDispositivosManuales === 'function') window.silenciarDispositivosManuales();
    if (typeof window.syncTransportButtons === 'function') window.syncTransportButtons(false);
    lastTransportAbsoluteTick = -1;
  
    // Resetear tracking de punch in/out
    if (typeof resetPunchInOutTracking === "function") {
      resetPunchInOutTracking();
    }
  
    // Limpiar snapshot de patrones al detener
    state.patternsSnapshot = null;
    state.patternsSnapshotBar = -1;
    window.AutoDjSessionReset?.limpiarBanderasDeCompas?.(state);
  
    // Detener Beat Sequencer independiente si está corriendo
    if (typeof beatSequencerState !== 'undefined' && beatSequencerState.playing) {
      beatSequencerState.playing = false;
      beatSequencerState.currentStep = 0;
    }
  
    // Usar API pública del hub para mantener estado interno consistente
    if (!AUTO_DJ_STABLE_RUNTIME && typeof ArrangementHub !== "undefined" && typeof ArrangementHub.stop === "function") {
      ArrangementHub.stop();
    }
    mobilePlayStabilizeUntilMs = 0;
    autoComposerMobileBpmLockBars = 0;
    schedulerResyncStrikeCount = 0;
    schedulerCriticalLagStrikeCount = 0;
    safetyTrimClipStrikeCount = 0;
    safetyTrimRecoveryCount = 0;
    setPerformanceMonitorRafActive(false);
    // Restaurar hover y tooltips al detener reproducción
    document.body.classList.remove("playing-mode");
    if (state.hoverAssistEnabled) document.body.classList.add("hover-assist");
    restoreNativeTooltips();
  
    // Restaurar Mixer al estado normal (sin indicadores de "playing")
    // Cancelar cualquier actualización pendiente del mixer
    if (mixerLiveSyncRafId) {
      cancelAnimationFrame(mixerLiveSyncRafId);
      mixerLiveSyncRafId = null;
      mixerLiveSyncPendingData = null;
    }
    document.querySelectorAll(".channel.channel-playing").forEach((panel) => {
      panel.classList.remove("channel-playing");
      const titleText = panel.querySelector(".channel-title-text");
      if (titleText) titleText.style.color = "";
    });
    lastMixerSyncStep = -1;
    // Sincronizar Mixer con instrumentos de tracks (no clips)
    if (typeof syncMixerInstrumentUi === "function") syncMixerInstrumentUi();
    restartPerformanceMonitorTimer();
    state.autoComposerTempoRampActive = false;
    transportHardMuted = true;
    if (autoComposerTransitionFxTimerId) {
      TimerRegistry.clear(autoComposerTransitionFxTimerId);
      autoComposerTransitionFxTimerId = null;
    }
    if (autoComposerGenreTransitionTimerId) {
      TimerRegistry.clear(autoComposerGenreTransitionTimerId);
      autoComposerGenreTransitionTimerId = null;
    }
    if (autoComposerGenreBlendTimerId) {
      TimerRegistry.clear(autoComposerGenreBlendTimerId);
      autoComposerGenreBlendTimerId = null;
    }
    state.autoComposerPendingGenre = null;
    clearAutomationWriteLatches();
    stopSongSynthOscillator();
    stopSonifyLabAudio({ hardMute: true });
    stopSawBladeEngine();
    clearPendingTransportStartRetry();
    transportStartRetryCount = 0;
    const safeVisualizer = globalThis.visualizerState && typeof globalThis.visualizerState === "object" ? globalThis.visualizerState : null;
    if (safeVisualizer && !safeVisualizer.paused) {
      setVisualizerPaused(true);
      visualizerAutoPausedByTransport = true;
    }
    if (hasWorkletTransport()) {
      transportWorkletNode.port.postMessage({ type: "stop" });
    }
    clearTransportTimer();
    if (audioCtx) {
      const now = audioCtx.currentTime;
      // Cancela antes un gesto de sección pendiente (RejillaDelCompas): si no, reabriría el bus al llegar su compás.
      if (drumsBus) { drumsBus.gain.cancelScheduledValues(now); drumsBus.gain.setTargetAtTime(0, now, 0.01); }
      if (musicBus) { musicBus.gain.cancelScheduledValues(now); musicBus.gain.setTargetAtTime(0, now, 0.01); }
      if (cueGain) cueGain.gain.setTargetAtTime(0, now, 0.01);
      if (masterBus) {
        // Un Play recién dado deja la subida programada al final de la cola vieja: sin esto, reabriría tras parar.
        masterBus.gain.cancelScheduledValues(now);
        masterBus.gain.setTargetAtTime(0, now, 0.01);
      }
      if (masterOutputGain) {
        // El respiro de un cambio de género deja programada la vuelta a 1 (transitions.js): sin cancelarla, pausar en
        // mitad del empalme reabría la salida uno o dos segundos después, con las colas que aún vivían (12-12).
        masterOutputGain.gain.cancelScheduledValues(now);
        masterOutputGain.gain.setTargetAtTime(0, now, 0.01);
      }
      if (delayWet) delayWet.gain.setTargetAtTime(0, now, 0.02);
      if (fxDelayWet) { fxDelayWet.gain.cancelScheduledValues(now); fxDelayWet.gain.setTargetAtTime(0, now, 0.02); }
      if (fxReverbWet) { fxReverbWet.gain.cancelScheduledValues(now); fxReverbWet.gain.setTargetAtTime(0, now, 0.02); }
      if (fxDelayFeedback) fxDelayFeedback.gain.setTargetAtTime(0, now, 0.02);
      if (instrumentDisperseFeedback) instrumentDisperseFeedback.gain.setTargetAtTime(0, now, 0.02);
      // THEREMIN: CANCELAR LA ENVOLVENTE ANTES DE SILENCIAR (2026-08-23, "paro el reproductor
      // y sigue sonando"). La frase del theremin programa rampas de ganancia HACIA EL FUTURO
      // (varias notas por compás, cada una con su ataque); un setTargetAtTime(0, now) sin
      // cancelScheduledValues deja esas rampas en la cola y se ejecutan igualmente después
      // del stop → el theremin vuelve a subir solo. Es el re-programador que resucita el
      // silencio, el mismo patrón del rumble y la gaita de aquí abajo.
      // Y el theremin del SUBSISTEMA es un nodo DISTINTO (window.ThereminSubsystem, no el
      // legacy window.thereminState): nadie lo paraba aquí. Los dos.
      if (thereminState.gainNode) {
        thereminState.gainNode.gain.cancelScheduledValues(now);
        thereminState.gainNode.gain.setTargetAtTime(0, now, 0.02);
      }
      if (thereminState.oscillator && thereminState.oscillator.frequency) {
        thereminState.oscillator.frequency.cancelScheduledValues(now);
      }
      if (window.ThereminSubsystem && typeof window.ThereminSubsystem.pararDelTodo === "function") {
        window.ThereminSubsystem.pararDelTodo();
      }
      if (sawBladeState.outputGain) sawBladeState.outputGain.gain.setTargetAtTime(0, now, 0.02);
      if (sawBladeState.exciterGain) sawBladeState.exciterGain.gain.setTargetAtTime(0, now, 0.02);
      if (instrumentBus) instrumentBus.gain.setTargetAtTime(0, now, 0.02);
      if (instrumentReverbSend) instrumentReverbSend.gain.setTargetAtTime(0, now, 0.02);
      // Parar el bed de rumble industrial (BufferSource en bucle): silenciar musicBus no
      // lo detiene → quedaría sonando zombi y se duplicaría en el siguiente play.
      if (typeof stopIndustrialRumbleBed === "function") stopIndustrialRumbleBed();
      // Parar el drone de gaita (osciladores en bucle): igual que el rumble, no se detiene
      // solo al silenciar el bus → quedaría un bordón zombi.
      if (typeof stopGaitaDrone === "function") stopGaitaDrone();
      // Parar el coro ritual de órbita (osciladores + ruido en bucle): mismo caso.
      if (typeof stopOrbitaRitual === "function") stopOrbitaRitual();
      // Y el siseo del vacío de órbita (BufferSource en loop): mismo caso.
      if (window.OrbitaVacio) window.OrbitaVacio.parar();
      // Y la capa psicoactiva de ingravidez/órbita (2026-11-03, «en pausa desde esta noche y siguen sonando cosas»): solo se
      // desmontaba desde el compás siguiente, que parado no llega; sus relojes seguían echando cuencos y presencias, y sus drones
      // sonaban en cuanto una nota del teclado o del mando reabría la salida. Con state.playing ya en false, esto la desmonta.
      if (typeof window.ensurePsychoactiveLayer === "function") window.ensurePsychoactiveLayer();
      if (typeof window.setDroneForBar === "function") window.setDroneForBar();
      // Y la cama de sueño (tres senos tenidos): igual, solo se soltaba desde el compás siguiente (12-15, «zumbido en pausa»).
      if (window.CamaDeSueno && typeof window.CamaDeSueno.parar === "function") window.CamaDeSueno.parar();
      // Parar el crackle de vinilo de lofi/hiphop (BufferSource en loop): mismo caso —
      // la función existía pero nadie la llamaba y el vinilo sobrevivía al stop.
      if (typeof stopGenreSignatureFx === "function") stopGenreSignatureFx();
      // Reabrir el sweep de sección: si se para durante un `break` (filtro cerrado a
      // 1500 Hz), el siguiente play arrancaba apagado hasta que el sweep volviera a correr.
      if (typeof resetSectionFilterSweep === "function") resetSectionFilterSweep();
      // Desmontar los LFO/ConstantSource de automatización continua y del sonido de
      // emoción: sus stop* existían pero nadie los llamaba — quedaban osciladores
      // vivos toda la sesión tras el stop.
      if (typeof stopContinuousAutomation === "function") stopContinuousAutomation();
      if (typeof stopEmotionSound === "function") stopEmotionSound();
      // SEGURIDAD: devolver el high-pass de máster a su base (un build EDM a medias dejaría
      // el filtro subido = "sin graves" al volver a dar play).
      if (window.EdmTransitions && typeof window.EdmTransitions.resetBuildFilter === "function") {
        window.EdmTransitions.resetBuildFilter();
      }
    }
    if (playheadRafId) {
      cancelAnimationFrame(playheadRafId);
      playheadRafId = 0;
    }
    playheadPendingStep = null;
    playheadRenderedStep = null;
    meterIdleDrawn = false;
    meterUiLastSignature = "";
    ensureGuideChallengeTimer();
    document.querySelectorAll(".step.playhead").forEach((s) => s.classList.remove("playhead"));
    document.querySelectorAll(".automation-step.playhead").forEach((s) => s.classList.remove("playhead"));
    document.querySelectorAll(".automation-mini-step.playhead").forEach((s) => s.classList.remove("playhead"));
    // Resetear playhead del arrangement
    if (typeof arrangementState !== "undefined") {
      arrangementState.currentBar = 0;
      // Las 4 vars arrangementPlayheadLast/Rendered* eran dead assigns (no declaradas
      // en ningun lado) y provocaban ReferenceError al pulsar stop. Eliminadas.
      updateArrangementPlayhead(0, { absoluteStep: 0, audioTime: 0 });
    }
    updateStatusStrip();
    refreshTutorialStepGate();
    refreshWorkspacePanelControls();
    scheduleAudioContextIdleSuspend();
    if (shouldSync) postLiveSyncMessage("transport-stop", { source });
  }

  window.stop = stop;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stop cargado');
})();
