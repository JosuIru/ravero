/**
 * AUTO-MIGRATED: ensureKeyboardAudibleRouting (Fase 3)
 */
(function() {
  'use strict';

  function ensureKeyboardAudibleRouting(forceRestoreGains = false) {
    let changed = false;
    if (state.masterPanelMuted) {
      state.masterPanelMuted = false;
      changed = true;
    }
    if (getBusPlaybackMultiplier("music") <= 0) {
      state.busMuted.music = false;
      if (state.busSolo.drums && !state.busSolo.music) state.busSolo.music = true;
      if (!Number.isFinite(state.busLevels.music) || state.busLevels.music < 0.2) state.busLevels.music = 0.9;
      changed = true;
    }
    if (!Number.isFinite(state.instrumentVol) || state.instrumentVol < 0.05) {
      if (typeof setInstrumentVolume === "function") setInstrumentVolume(0.7);
      else state.instrumentVol = 0.7;
      changed = true;
    }
    const needsGainRestore = Boolean(
      forceRestoreGains
      && audioCtx
      && (
        (masterBus && Number(masterBus.gain?.value) <= 0.0005)
        || (masterOutputGain && Number(masterOutputGain.gain?.value) <= 0.0005)
        || (instrumentBus && Number(instrumentBus.gain?.value) <= 0.0005)
      )
    );
    if (!changed && !needsGainRestore) return false;
    updateBusRouting();
    if (masterBus && audioCtx) {
      // Ley POST: referencia fija en la cabeza; el volumen del usuario, post-limitador.
      const targetMaster = clamp(Number(document.getElementById("masterVol")?.value ?? state.masterVol ?? 1), 0, 1.5);
      masterBus.gain.setTargetAtTime(1, audioCtx.currentTime, 0.02);
        if (typeof window.applyMasterUserVolume === "function") window.applyMasterUserVolume(targetMaster);
    }
    if (instrumentBus && audioCtx) {
      instrumentBus.gain.setTargetAtTime(Math.max(0.0001, state.instrumentVol), audioCtx.currentTime, 0.02);
    }
    applyMasterPanelOutputState({ transportActive: true, timeConstant: 0.02 });
    refreshWorkspacePanelControls();
    return true;
  }

  window.ensureKeyboardAudibleRouting = ensureKeyboardAudibleRouting;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureKeyboardAudibleRouting cargado');
})();
