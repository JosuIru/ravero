/**
 * AUTO-MIGRATED: tuneGlobalMobileRuntimeCaps (Fase 3)
 */
(function() {
  'use strict';

  function tuneGlobalMobileRuntimeCaps(lagAvg, lagPeak, fps, audioHealth, hidden) {
    // OJO DISFRAZ: en deploy IS_MOBILE_DEVICE=false en teléfonos reales → este tuner móvil
    // NUNCA corría en producción. __NGM_REAL_MOBILE (shim del build) ve el teléfono real.
    if (!IS_MOBILE_DEVICE && window.__NGM_REAL_MOBILE !== true) return;
    const nowMs = Date.now();
    if (nowMs - mobileRuntimeLastTuneAt < 900) return;
    mobileRuntimeLastTuneAt = nowMs;
  
    if (!state.playing || hidden) {
      mobileRuntimeCapsProfile = "default";
      if (mobileManagedVisualizerPause) {
        const viz = getPerfVisualizerState();
        if (viz?.paused && !audioStressProtectionActive && !autoDjManagedVisualizerPause) setVisualizerPaused(false);
        mobileManagedVisualizerPause = false;
      }
      if (!audioStressProtectionActive && !state.autoComposerEnabled && !isMobileFastActive()) {
        runtimeMaxDrumVoices = MAX_DRUM_VOICES;
        runtimeMaxInstrumentVoices = MAX_INSTRUMENT_VOICES;
      }
      return;
    }
  
    // FIX critico: valores antiguos (6/5 balanced, min 4/3) saturaban pool —
    // un kit basico kick+snare+hihat+clap+bass ya usa 5 voces. Subidos a 14/10
    // (balanced) con minimos 8/6 para dar aire real.
    let nextProfile = "balanced";
    let nextDrum = 14;
    let nextInstrument = 10;
    // fps<=0 = medidor rAF muerto (sin datos), NO "0 frames": ignorarlo (mismo fix
    // que update-audio-stress-guard/tune-runtime-caps).
    const fpsMeterAlive = Number.isFinite(fps) && fps > 0;
    const hard = audioStressProtectionActive || audioHealth === "clip" || lagPeak > 68 || (fpsMeterAlive && fps < 15);
    const medium = !hard && (audioHealth === "load" || lagPeak > 50 || lagAvg > 30 || (fpsMeterAlive && fps < 22));

    if (hard) {
      nextProfile = "hard";
      nextDrum = 10;
      nextInstrument = 7;
    } else if (medium) {
      nextProfile = "medium";
      nextDrum = 12;
      nextInstrument = 8;
    } else if (isMobileFastActive()) {
      nextProfile = "mobile-fast";
      nextDrum = 10;
      nextInstrument = 7;
    }

    nextDrum = Math.max(8, Math.min(MAX_DRUM_VOICES, Math.round(nextDrum)));
    nextInstrument = Math.max(6, Math.min(MAX_INSTRUMENT_VOICES, Math.round(nextInstrument)));
    if (!state.autoComposerEnabled) {
      runtimeMaxDrumVoices = nextDrum;
      runtimeMaxInstrumentVoices = nextInstrument;
    }
  
    const viz = getPerfVisualizerState();
    const shouldPauseViz = Boolean(viz && (isWorkspacePanelOutOfView("visualizer") || medium || hard || performanceProfile === "eco"));
    if (shouldPauseViz && viz && !viz.paused) {
      setVisualizerPaused(true);
      mobileManagedVisualizerPause = true;
    } else if (!shouldPauseViz && mobileManagedVisualizerPause && viz?.paused && !autoDjManagedVisualizerPause) {
      setVisualizerPaused(false);
      mobileManagedVisualizerPause = false;
    }
  
    mobileRuntimeCapsProfile = nextProfile;
  }

  window.tuneGlobalMobileRuntimeCaps = tuneGlobalMobileRuntimeCaps;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] tuneGlobalMobileRuntimeCaps cargado');
})();
