/**
 * ============================================================================
 * DEBUG UTILITIES
 * Funciones de diagnóstico y debug para desarrollo
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // DEBUG AUDIO SOURCES
  // ============================================

  function debugAudioSources() {
    const state = window.state || {};
    const audioCtx = window.audioCtx;

    console.log("=== DEBUG AUDIO SOURCES ===");
    console.log("state.playing:", state.playing);
    console.log("audioCtx state:", audioCtx?.state);
    console.log("--- Osciladores activos ---");

    if (typeof window.sonifyDroneOsc !== "undefined" && window.sonifyDroneOsc) {
      console.log("✓ sonifyDroneOsc ACTIVO (Lab Sonico Drone)");
    }
    if (typeof window.songSynthOscillator !== "undefined" && window.songSynthOscillator) {
      console.log("✓ songSynthOscillator ACTIVO (Song Synth)");
    }
    if (typeof window.instrumentRingOsc !== "undefined" && window.instrumentRingOsc) {
      console.log("✓ instrumentRingOsc ACTIVO (Ring Modulator)");
    }
    if (typeof window.thereminState !== "undefined" && window.thereminState?.oscillator) {
      console.log("✓ thereminState.oscillator ACTIVO (Theremin)");
    }
    if (typeof window.sawBladeState !== "undefined" && window.sawBladeState?.active) {
      console.log("✓ sawBladeState ACTIVO (Sierra Musical)");
    }

    console.log("--- Auto DJ ---");
    console.log("autoComposerEnabled:", state.autoComposerEnabled);

    console.log("--- Sampler ---");
    console.log("instrumentPreset:", state.instrumentPreset);
    console.log("instrumentSamplerBank:", state.instrumentSamplerBank);
    console.log("instrumentSampleBuffer:", window.instrumentSampleBuffer ? "cargado" : "NO cargado");

    if (typeof window.getInstrumentPlaybackDebugSnapshot === "function") {
      console.log("instrumentPlayback:", window.getInstrumentPlaybackDebugSnapshot());
    }

    const instrumentSampleMap = window.instrumentSampleMap;
    console.log("instrumentSampleMap zones:", Array.isArray(instrumentSampleMap) ? instrumentSampleMap.length : 0);

    if (Array.isArray(instrumentSampleMap) && instrumentSampleMap.length) {
      const preview = instrumentSampleMap.slice(0, 8).map((zone) => {
        const min = Number.isFinite(zone?.midiMin) ? zone.midiMin : zone?.midi;
        const max = Number.isFinite(zone?.midiMax) ? zone.midiMax : zone?.midi;
        const range = Number.isFinite(min) && Number.isFinite(max) && max > min
          ? `${min}-${max}`
          : `${zone?.midi ?? "?"}`;
        return `${zone?.name || "sample"}@${range}`;
      });
      console.log("instrumentSampleMap preview:", preview);
    }

    console.log("--- Para silenciar todo, ejecuta: window.silenceAll() ---");
  }

  // ============================================
  // SILENCE ALL
  // ============================================

  function silenceAll() {
    console.log("Silenciando todas las fuentes...");

    if (typeof window.stop === "function") window.stop();
    if (typeof window.stopSonifyDrone === "function") window.stopSonifyDrone(true);
    if (typeof window.stopSongSynthOscillator === "function") window.stopSongSynthOscillator();
    if (typeof window.stopSawBladeEngine === "function") window.stopSawBladeEngine();

    const masterOutputGain = window.masterOutputGain;
    const audioCtx = window.audioCtx;
    if (masterOutputGain && audioCtx) {
      masterOutputGain.gain.setValueAtTime(0, audioCtx.currentTime);
    }

    console.log("Todo silenciado.");
  }

  // ============================================
  // INSTRUMENT SOLO MODE (DIAGNÓSTICO)
  // ============================================

  let instrumentSoloModeActive = false;
  let instrumentSoloModePreviousState = null;

  function testInstrumentsSolo() {
    const state = window.state || {};
    const audioCtx = window.audioCtx;
    const instrumentBus = window.instrumentBus;

    if (instrumentSoloModeActive) {
      console.log("[SoloInstrumentos] Ya está activo. Usa window.testInstrumentsNormal() para restaurar.");
      return;
    }

    // Guardar estado anterior
    instrumentSoloModePreviousState = {
      muted: new Set(state.muted),
      instrumentVol: state.instrumentVol,
      sidechainAmount: state.sidechainAmount,
      masterVol: state.masterVol,
    };

    // Silenciar todos los drums y bass
    ["kick", "snare", "hihat", "clap", "bass"].forEach(track => {
      state.muted.add(track);
    });

    // Aumentar volumen del instrumento
    state.instrumentVol = 0.95;
    if (instrumentBus && audioCtx) {
      instrumentBus.gain.setTargetAtTime(0.95, audioCtx.currentTime, 0.02);
    }

    // Reducir sidechain para que no comprima
    state.sidechainAmount = 0.05;

    // Actualizar UI de mixers
    document.querySelectorAll(".track-mute").forEach(btn => {
      const track = btn.closest(".channel")?.dataset?.channel;
      if (track && state.muted.has(track)) {
        btn.classList.add("active");
      }
    });

    instrumentSoloModeActive = true;
    console.log("[SoloInstrumentos] ACTIVADO - Solo se escuchan instrumentos. Usa window.testInstrumentsNormal() para restaurar.");
  }

  function testInstrumentsNormal() {
    const state = window.state || {};
    const audioCtx = window.audioCtx;
    const instrumentBus = window.instrumentBus;

    if (!instrumentSoloModeActive || !instrumentSoloModePreviousState) {
      console.log("[SoloInstrumentos] No hay estado previo que restaurar.");
      return;
    }

    // Restaurar estado
    state.muted = instrumentSoloModePreviousState.muted;
    state.instrumentVol = instrumentSoloModePreviousState.instrumentVol;
    state.sidechainAmount = instrumentSoloModePreviousState.sidechainAmount;

    if (instrumentBus && audioCtx) {
      instrumentBus.gain.setTargetAtTime(state.instrumentVol, audioCtx.currentTime, 0.02);
    }

    // Actualizar UI
    document.querySelectorAll(".track-mute").forEach(btn => {
      const track = btn.closest(".channel")?.dataset?.channel;
      if (track) {
        btn.classList.toggle("active", state.muted.has(track));
      }
    });

    instrumentSoloModeActive = false;
    instrumentSoloModePreviousState = null;
    console.log("[SoloInstrumentos] DESACTIVADO - Mezcla restaurada.");
  }

  // ============================================
  // INSTRUMENT MODE FORCING
  // ============================================

  let instrumentSynthModeForced = false;
  let instrumentRealModeForced = false;

  function forceInstrumentSynthMode() {
    instrumentSynthModeForced = true;
    instrumentRealModeForced = false;
    console.log("[Debug] Forzando modo SYNTH para instrumentos");
  }

  function forceInstrumentRealMode() {
    instrumentRealModeForced = true;
    instrumentSynthModeForced = false;
    console.log("[Debug] Forzando modo REAL para instrumentos");
  }

  function clearInstrumentModeForce() {
    instrumentSynthModeForced = false;
    instrumentRealModeForced = false;
    console.log("[Debug] Modo de instrumento liberado (automático)");
  }

  function isInstrumentSynthModeForced() {
    return instrumentSynthModeForced;
  }

  function isInstrumentRealModeForced() {
    return instrumentRealModeForced;
  }

  // ============================================
  // DIAGNÓSTICO DE SATURACIÓN
  // ============================================

  function diagnoseSaturation() {
    const state = window.state || {};
    const masterOutputGain = window.masterOutputGain;
    const masterLimiterNode = window.masterLimiterNode;

    console.log("=== DIAGNÓSTICO DE SATURACIÓN ===");
    console.log("masterFuzz:", state.masterFuzz);
    console.log("masterComp:", state.masterComp);
    console.log("masterCeiling:", state.masterCeiling);
    console.log("sidechainAmount:", state.sidechainAmount);

    if (masterOutputGain) {
      console.log("masterOutputGain.gain.value:", masterOutputGain.gain.value);
    }
    if (masterLimiterNode) {
      console.log("masterLimiter ceiling:", masterLimiterNode.threshold?.value);
    }

    // Verificar niveles de buses
    console.log("busLevels:", state.busLevels);
    console.log("instrumentVol:", state.instrumentVol);

    // AutoDJ gain staging
    if (window.AutoDjAPI?.SAFE_LIMITS) {
      console.log("AutoDJ SAFE_LIMITS:", window.AutoDjAPI.SAFE_LIMITS);
    }
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const DebugUtils = {
    debugAudioSources,
    silenceAll,
    testInstrumentsSolo,
    testInstrumentsNormal,
    forceInstrumentSynthMode,
    forceInstrumentRealMode,
    clearInstrumentModeForce,
    isInstrumentSynthModeForced,
    isInstrumentRealModeForced,
    diagnoseSaturation,
  };

  // Export interno
  window._debugUtils = DebugUtils;

  // Exports públicos (compatibilidad con código existente)
  window.debugAudioSources = debugAudioSources;
  window.silenceAll = silenceAll;
  window.testInstrumentsSolo = testInstrumentsSolo;
  window.testInstrumentsNormal = testInstrumentsNormal;
  window.forceInstrumentSynthMode = forceInstrumentSynthMode;
  window.forceInstrumentRealMode = forceInstrumentRealMode;
  window.clearInstrumentModeForce = clearInstrumentModeForce;
  window.diagnoseSaturation = diagnoseSaturation;

  console.log('[DebugUtils] Módulo cargado');

})();
