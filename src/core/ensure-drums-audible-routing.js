/**
 * AUTO-MIGRATED: ensureDrumsAudibleRouting (Fase 3)
 */
(function() {
  'use strict';

  function ensureDrumsAudibleRouting(forceRestoreGains = false) {
    let changed = false;
    if (getBusPlaybackMultiplier("drums") <= 0) {
      state.busMuted.drums = false;
      if (state.busSolo.music && !state.busSolo.drums) state.busSolo.drums = true;
      if (!Number.isFinite(state.busLevels.drums) || state.busLevels.drums < 0.2) state.busLevels.drums = 0.92;
      changed = true;
    }
    const needsGainRestore = Boolean(
      forceRestoreGains
      && audioCtx
      && (
        (drumsBus && Number(drumsBus.gain?.value) <= 0.0005)
        || (drumsBusPreGainNode && Number(drumsBusPreGainNode.gain?.value) <= 0.0005)
      )
    );
    if (!changed && !needsGainRestore) return false;
    updateBusRouting();
    if (drumsBus && audioCtx) {
      drumsBus.gain.setTargetAtTime(Math.max(0.0001, getBusPlaybackMultiplier("drums")), audioCtx.currentTime, 0.02);
    }
    if (drumsBusPreGainNode && audioCtx && Number(drumsBusPreGainNode.gain?.value) <= 0.0005) {
      // ARBITRAJE (2026-07-08): antes este rescate pisaba el nodo con un suelo fijo
      // 0.62 que no correspondía a ningún target de género (tercer escritor del
      // preGain). Delegamos en el DUEÑO único, que restaura el target por género
      // con sus trims (medidor/fusión/presencia) — mismo rescate, valor correcto.
      if (typeof updateBusPreGainsForGenre === "function") {
        updateBusPreGainsForGenre();
      } else {
        drumsBusPreGainNode.gain.setTargetAtTime(0.62, audioCtx.currentTime, 0.04);
      }
    }
    refreshWorkspacePanelControls();
    return true;
  }

  window.ensureDrumsAudibleRouting = ensureDrumsAudibleRouting;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureDrumsAudibleRouting cargado');
})();
