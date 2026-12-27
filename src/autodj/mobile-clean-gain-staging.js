/**
 * AUTO-MIGRATED: applyMobileCleanGainStaging (Fase 3)
 */
(function() {
  'use strict';

  function applyMobileCleanGainStaging() {
    if (!IS_MOBILE_DEVICE && window.innerWidth > 980) return;
  
    const masterVolInput = document.getElementById("masterVol");
    const masterCompInput = document.getElementById("masterComp");
    const masterFuzzInput = document.getElementById("masterFuzz");
    const sidechainInput = document.getElementById("sidechain");
    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const bassHeavy = getAutoComposerLowEndGuard(genre);
    const tinySpeaker = window.innerWidth <= 430;
    const safeMasterVol = bassHeavy ? 0.72 : (tinySpeaker ? 0.76 : 0.8);
    const safeComp = bassHeavy ? 0.5 : 0.56;
    const safeFuzz = bassHeavy ? 0.045 : (tinySpeaker ? 0.055 : 0.075);
    const safeSidechain = bassHeavy ? 0.5 : 0.58;
  
    if (masterVolInput && Number(masterVolInput.value) > safeMasterVol) {
      masterVolInput.value = String(safeMasterVol);
      masterVolInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (masterCompInput && Number(masterCompInput.value) > safeComp) {
      masterCompInput.value = String(safeComp);
      masterCompInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (masterFuzzInput && Number(masterFuzzInput.value) > safeFuzz) {
      masterFuzzInput.value = String(safeFuzz);
      masterFuzzInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (sidechainInput && Number(sidechainInput.value) > safeSidechain) {
      sidechainInput.value = String(safeSidechain);
      sidechainInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  
    // Móvil: dejar headroom real antes del compresor/limiter. Si los buses entran
    // demasiado calientes, el ceiling evita clipping digital pero el sonido ya llega
    // aplastado y sucio, especialmente en altavoz pequeño.
    state.busLevels.drums = Math.min(Number(state.busLevels.drums ?? 1), bassHeavy ? 0.88 : (tinySpeaker ? 0.94 : 1.02));
    state.busLevels.music = Math.min(Number(state.busLevels.music ?? 1), bassHeavy ? 0.86 : (tinySpeaker ? 0.92 : 1.0));
    if (Number(state.instrumentVol) > (bassHeavy ? 0.84 : (tinySpeaker ? 0.9 : 0.96))) {
      const targetVol = bassHeavy ? 0.84 : (tinySpeaker ? 0.9 : 0.96);
      if (typeof setInstrumentVolume === "function") {
        setInstrumentVolume(targetVol);
        if (instrumentBus && audioCtx) {
          instrumentBus.gain.setTargetAtTime(Math.max(0.0001, targetVol), audioCtx.currentTime, 0.03);
        }
      } else {
        state.instrumentVol = targetVol;
      }
    }
    if (Number(state.masterEqLow) > (bassHeavy ? 0.6 : 1.2)) {
      setMasterEqBands(bassHeavy ? 0.6 : 1.2, state.masterEqMid, state.masterEqHigh);
    }
    updateMasterPostToneShaping();
    updateBusRouting();
  
    const channelSafeVol = {
      kick: 0.82,
      snare: 0.7,
      hihat: 0.58,
      bass: 0.74,
      clap: 0.64,
    };
  
    TRACKS.forEach((track) => {
      const panel = document.querySelector(`.channel[data-channel="${track}"]`);
      const volInput = panel?.querySelector(".vol");
      const panInput = panel?.querySelector(".pan");
      const filterInput = panel?.querySelector(".filter");
      if (!volInput || !panInput || !filterInput) return;
      const maxVol = Number(channelSafeVol[track] ?? 0.78);
      if (Number(volInput.value) > maxVol) {
        volInput.value = String(maxVol);
        syncChannelUiToAudio(track, volInput.value, panInput.value, filterInput.value);
        refreshChannelCompactSummary(track);
      }
    });
  }

  window.applyMobileCleanGainStaging = applyMobileCleanGainStaging;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyMobileCleanGainStaging cargado');
})();
