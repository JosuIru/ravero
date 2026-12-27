/**
 * AUTO-MIGRATED: applyMobileFastSimplifications (Fase 3)
 */
(function() {
  'use strict';

  function applyMobileFastSimplifications() {
    if (!isMobileFastActive()) return;
    state.showInstrumentSection = false;
    state.showLabSection = false;
    state.showMasterSection = true;
    state.showPerformanceHud = false;
    state.detailMode = "basic";
    state.uiTier = "essential";
    state.calmMode = true;
    state.hoverAssistEnabled = false;
    performanceDiagnosticsExpanded = false;
    autoDjDiagnosticsExpanded = false;
    liveControlDiagnosticsExpanded = false;
    instrumentDiagnosticsExpanded = false;
    state.panelMinimized = new Set([...state.panelMinimized].filter((key) => MOBILE_FAST_ALLOWED_PANELS.has(key)));
    state.panelOrder = state.panelOrder.filter((key) => MOBILE_FAST_ALLOWED_PANELS.has(key));
    if (visualizerState?.running) stopVisualizerLoop();
    if (visualizerState) visualizerState.paused = true;
    runtimeMaxDrumVoices = Math.max(8, Math.min(MAX_DRUM_VOICES, 12));
    runtimeMaxInstrumentVoices = Math.max(6, Math.min(MAX_INSTRUMENT_VOICES, 8));
    applyDefaultMixerChannelDensity(true);
    applyMobileCleanGainStaging();
    applyQuickDockVisibilityProfile(true);
    setPerformanceProfile("eco");
    setAudioTimingMode("eco", { save: false });
  }

  window.applyMobileFastSimplifications = applyMobileFastSimplifications;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMobileFastSimplifications cargado');
})();
