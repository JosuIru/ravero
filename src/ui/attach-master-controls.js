/**
 * AUTO-MIGRATED: attachMasterControls (Fase 3)
 */
(function() {
  'use strict';

  function attachMasterControls() {
    // Inicializar módulos de audio/instrumentos/MIDI/sequencer
    if (typeof DrumSynthEngine !== "undefined" && DrumSynthEngine.init) {
      DrumSynthEngine.init();
    }
    if (typeof InstrumentEngine !== "undefined" && InstrumentEngine.init) {
      InstrumentEngine.init();
    }
    if (typeof MidiController !== "undefined" && MidiController.init) {
      MidiController.init();
    }
    if (typeof PatternEngine !== "undefined" && PatternEngine.init) {
      PatternEngine.init();
    }
  
    // NOTA: Los módulos UI (MasterControls, InstrumentControls, AutoDJControls,
    // WorkspaceControls, LabControls, ThereminSawbladeControls) se inicializan
    // en el bloque principal más abajo para evitar duplicación
  
    attachChannelControls();
    loadShortcutBindings();
    loadShortcutStrictMode();
    loadShortcutStrictAutofix();
    loadWorkspaceLayoutSlots();
    loadUiThemePreference();
    loadStartupVisualScenePreference();
    externalLiveControl.midiCcMap = loadStoredMidiCcMap();
    populateMidiLearnTargets();
    refreshMidiLearnControls();
    renderMidiMappingUi();
    attachMidiLearnClickBinding();
    renderShortcutActionOptions();
    refreshShortcutEditorUi();
    refreshStartupVisualSceneControls();
    refreshWorkspaceLayoutStatus("listo");
    initPerformanceMonitor();
    applyTransportTimingProfile(performanceProfile, { force: true });
    attachAudioUnlockBindings();
    initSliderAccessibility(); // Accesibilidad de sliders
  
  
    document.getElementById("playBtn")?.addEventListener("click", start);
    document.getElementById("stopBtn")?.addEventListener("click", stop);
  
  
    // ===== Listeners de Arrangement (siempre activos) =====
    document.getElementById("arrangementClearBtn")?.addEventListener("click", () => {
      clearArrangementPanelState();
    });
    document.getElementById("quickGenerateBeatBtn")?.addEventListener("click", () => {
      if (window.SimpleMode && typeof window.SimpleMode.show === "function") {
        window.SimpleMode.show();
        return;
      }
      generateQuickRandomBeat();
    });
  
  
  
  
    registerAutomationWriteGesture("masterFuzz", "masterFuzz");
    registerAutomationWriteGesture("sidechain", "sidechain");
    registerAutomationWriteGesture("returnDelayLevel", "returnDelayLevel");
    registerAutomationWriteGesture("returnReverbLevel", "returnReverbLevel");
    registerAutomationWriteGesture("busDrumsVol", "busDrumsVol");
    registerAutomationWriteGesture("busMusicVol", "busMusicVol");
    registerAutomationWriteGesture("instrumentDistort", "instrumentDistort");
    registerAutomationWriteGesture("instrumentFold", "instrumentFold");
    registerAutomationWriteGesture("instrumentCrush", "instrumentCrush");
  
    const drumsVol = document.getElementById("busDrumsVol");
    const musicVol = document.getElementById("busMusicVol");
    if (drumsVol) drumsVol.value = String(state.busLevels.drums);
    if (musicVol) musicVol.value = String(state.busLevels.music);
    const returnDelayLevel = document.getElementById("returnDelayLevel");
    const returnReverbLevel = document.getElementById("returnReverbLevel");
    const sidechainSource = document.getElementById("sidechainSource");
    const cueVolume = document.getElementById("cueVolume");
    const cueOutputMode = document.getElementById("cueOutputMode");
    const masterEqLow = document.getElementById("masterEqLow");
    const masterEqMid = document.getElementById("masterEqMid");
    const masterEqHigh = document.getElementById("masterEqHigh");
    if (returnDelayLevel) returnDelayLevel.value = String(state.returnDelayLevel);
    if (returnReverbLevel) returnReverbLevel.value = String(state.returnReverbLevel);
    if (sidechainSource) sidechainSource.value = state.sidechainSource;
    if (cueVolume) cueVolume.value = String(state.cueVolume);
    if (cueOutputMode) cueOutputMode.value = state.cueOutputMode;
    if (masterEqLow) masterEqLow.value = String(state.masterEqLow);
    if (masterEqMid) masterEqMid.value = String(state.masterEqMid);
    if (masterEqHigh) masterEqHigh.value = String(state.masterEqHigh);
    setMasterEqBands(state.masterEqLow, state.masterEqMid, state.masterEqHigh);
    setMasterEqEnabled(state.masterEqEnabled);
    updateCueRouting();
    setMonoCheck(state.masterMonoCheck);
    refreshPdcInspectorUi();
    setPdcMeasureStatus("listo");
    refreshRecoveryUi();
    updateRecoveryStatus("listo");
    updateBusButtons();
    ensureAllAutomationLanes();
    refreshAutomationUi();
  
    attachKeyboardShortcuts();
    markChannelSecondaryControls();
    refreshSceneButtons();
    refreshSceneRecallControls();
    refreshAutoComposerControls();
    refreshAutoComposerDebugPanel();
    refreshArrangementButton();
    updateArrangementLabel("Loop");
    refreshClipButtons();
    const sampleRootInput = document.getElementById("instrumentSampleRoot");
    const sampleGrainInput = document.getElementById("instrumentSampleGrain");
    const sampleHumanizeInput = document.getElementById("instrumentSampleHumanize");
    const sampleRoundRobinInput = document.getElementById("instrumentSampleRoundRobin");
    const sampleLengthInput = document.getElementById("instrumentSampleLength");
    const samplePunchInput = document.getElementById("instrumentSamplePunch");
    const samplerBankInput = document.getElementById("instrumentSamplerBank");
    const realPresetInput = document.getElementById("instrumentRealPreset");
    const keymapInput = document.getElementById("instrumentKeymap");
    if (sampleRootInput) sampleRootInput.value = String(state.instrumentSampleRootMidi);
    if (sampleGrainInput) sampleGrainInput.value = String(state.instrumentSampleGrain);
    if (sampleHumanizeInput) sampleHumanizeInput.value = String(state.instrumentSampleHumanize);
    if (sampleRoundRobinInput) sampleRoundRobinInput.value = String(state.instrumentSampleRoundRobin);
    if (sampleLengthInput) sampleLengthInput.value = String(state.instrumentSampleLength);
    if (samplePunchInput) samplePunchInput.value = String(state.instrumentSamplePunch);
    if (samplerBankInput) samplerBankInput.value = state.instrumentSamplerBank;
    if (realPresetInput) {
      realPresetInput.value = Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, state.instrumentSamplerBank)
        ? state.instrumentSamplerBank
        : DEFAULT_REAL_SAMPLER_BANK;
    }
    if (keymapInput) keymapInput.value = state.instrumentKeyboardMap;
    refreshInstrumentLatchButton();
    refreshInstrumentMicButtons();
    // NO cargar el sampler bank automáticamente - diferir hasta gesto del usuario
    // Esto evita crear el AudioContext antes del gesto y la advertencia del navegador
    if (state.instrumentSamplerBank !== "none" && !instrumentSampleBuffer) {
      updateInstrumentMicStatus("Sampler de micro: banco listo para cargar al interactuar.");
      // El banco se cargará cuando el usuario presione Play o use el instrumento
    } else if (!instrumentSampleBuffer) {
      updateInstrumentMicStatus("Sampler de micro: sin muestra cargada.");
    }
    loadWorkspaceUiState();
    initWorkspaceToolsDock();
    initWorkspacePanels();
    initGlobalTooltips();
    initWorkspacePanelVisibilityObserver();
    applyWorkspaceUiState();
    workspaceLastViewportWidth = window.innerWidth;
    workspaceLastViewportHeight = window.innerHeight;
    workspaceLastViewportBucket = getWorkspaceViewportBucket(window.innerWidth);
    workspaceLastViewportOrientation = getWorkspaceViewportOrientation(window.innerWidth, window.innerHeight);
    setMobileSidebarOpen(false);
    applyPanelPopoutModeFromUrl();
    window.addEventListener("resize", requestWorkspaceUiResizeRefresh);
    window.addEventListener("orientationchange", requestWorkspaceUiResizeRefresh);
  
    // Inicializar RecoveryManager con callbacks
    if (typeof RecoveryManager !== "undefined" && RecoveryManager.init) {
      RecoveryManager.init({
        getProjectSnapshot,
        hashProjectSnapshot,
        applyProjectSnapshot,
        showToast,
        setThrottledStatusText
      });
    }
  
    restoreAutosavedProjectIfAny();
    setupHistoryTracking();
    setupProjectAutosave();
    autosaveProjectNow(true);
    setReactorEvolve(state.reactorEvolveEnabled);
    setReactorLatch(false);
    setReactorMacroArmed(false);
    setReactorMacroPlay(state.reactorMacroPlay);
    loadGuideProgress();
    renderGuide(state.currentGuideKey);
    setGuideChallenge(false);
    ensureGuideChallengeTimer(true);
    updateReactorInfo("Reactor listo. Usa Lock en cada canal para proteger pistas.");
    updateClipStatus();
    updateStatusStrip();
    refreshMidiInputList();
    updateLiveControlStatus("inactivo");
    updateVisualizerEmbedStatus("inactivo");
    refreshSonifyPauseButton();
    refreshMarkovPauseButton();
    renderPianoKeyboard();
    applyStartupVisualScenePreference();
    setTimeout(() => initGlobalTooltips(), 240);
  }

  window.attachMasterControls = attachMasterControls;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] attachMasterControls cargado');
})();
