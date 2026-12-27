/**
 * AUTO-MIGRATED: applyAudioStressProtection (Fase 3)
 */
(function() {
  'use strict';

  function applyAudioStressProtection(active, context = {}) {
    const enable = Boolean(active);
    const lagPeak = Number(context.lagPeak) || 0;
    if (enable) {
      const wasProtected = audioStressProtectionActive;
      audioStressProtectionActive = true;
      // Antes: movil 12 → saturaba pool con clap(4) + kick + snare + hihat + bass.
      // Ahora 16 mantiene margen incluso bajo stress. OJO DISFRAZ: IS_MOBILE_DEVICE=false en
      // teléfonos reales de deploy → pisos de ESCRITORIO bajo estrés; __NGM_REAL_MOBILE los corrige.
      const esMovilRealStress = IS_MOBILE_DEVICE || window.__NGM_REAL_MOBILE === true;
      runtimeMaxDrumVoices = Math.max(8, Math.min(MAX_DRUM_VOICES, esMovilRealStress ? 16 : 24));
      runtimeMaxInstrumentVoices = Math.max(6, Math.min(MAX_INSTRUMENT_VOICES, esMovilRealStress ? 8 : 16));
      runAudioStabilityMaintenanceGuarded({ aggressive: true });
      // Antes de bajar nada: la foto de cómo estaba, para devolverlo cuando pase (congelado-prestado.js).
      window.CongeladoPrestado?.congelar('estrés de audio', { perfil: performanceProfile, tiempoDeAudio: audioTimingMode });
      if (performanceProfile !== "eco") setPerformanceProfile("eco", { refresh: false });
      if (audioTimingMode !== "eco") setAudioTimingMode("eco");
      if (state.autoComposerEnabled) {
        state.autoComposerStableSoundLock = true;
        // Transiciones y carácter solo se recortan en el teléfono; en un ordenador la protección es de render
        // (voces, perfil, mantenimiento), no de música (plan de fluidez 2.2, 11-03).
        if (esMovilRealStress) {
          state.autoComposerTransitionFxEnabled = false;
          state.autoComposerBehaviorMode = "smooth";
        }
        state.autoComposerMaintenanceMode = "hard";
        refreshAutoComposerControls();
      }
      if (IS_MOBILE_DEVICE && thereminState.webcamActive) {
        stopWebcamTracking();
        updateThereminWebcamStatus("Webcam pausada por guardia de audio.", true);
      }
      if (IS_MOBILE_DEVICE && !isWorkspacePanelOutOfView("visualizer")) {
        setVisualizerPaused(true);
      }
      if (isMeteringActive && (IS_MOBILE_DEVICE || lagPeak > 75)) {
        stopProfessionalMetering();
        const meterStartBtn = document.getElementById("meterStartBtn");
        if (meterStartBtn) {
          meterStartBtn.textContent = tUi("meterStart");
          meterStartBtn.classList.remove("active");
        }
      }
      return !wasProtected;
    }
    if (!audioStressProtectionActive) return false;
    audioStressProtectionActive = false;
    runtimeMaxDrumVoices = MAX_DRUM_VOICES;
    runtimeMaxInstrumentVoices = MAX_INSTRUMENT_VOICES;
    return true;
  }

  window.applyAudioStressProtection = applyAudioStressProtection;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyAudioStressProtection cargado');
})();
