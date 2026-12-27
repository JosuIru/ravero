/**
 * AUTO-MIGRATED: stopTrackSolo (Fase 3)
 */
(function() {
  'use strict';

  function stopTrackSolo() {
    const trackUniverse = new Set([
      ...TRACKS,
      ...Object.keys(state.channels || {}),
      ...((arrangementState?.tracks || []).map((t) => t.id)),
    ]);
    trackUniverse.forEach((t) => {
      if (state.channels?.[t]) state.channels[t].solo = false;
    });
    state.soloed.clear();
  
    if (typeof updateBusRouting === "function") {
      updateBusRouting();
    }
    if (typeof arrangementState !== "undefined" && arrangementState && trackSoloPrevLoopEnabled !== null) {
      setArrangementLoop(trackSoloPrevLoopStart, trackSoloPrevLoopEnd, trackSoloPrevLoopEnabled);
      trackSoloPrevLoopEnabled = null;
      trackSoloPrevLoopStart = 0;
      trackSoloPrevLoopEnd = 0;
    }
  
    // Actualizar UI
    document.querySelectorAll('.track-solo').forEach(btn => {
      btn.classList.remove('active');
    });
    document.querySelectorAll('.track-play').forEach(btn => {
      btn.classList.remove('active');
    });
  }

  window.stopTrackSolo = stopTrackSolo;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] stopTrackSolo cargado');
})();
