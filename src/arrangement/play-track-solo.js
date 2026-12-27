/**
 * AUTO-MIGRATED: playTrackSolo (Fase 3)
 */
(function() {
  'use strict';

  function playTrackSolo(trackId) {
    const trackUniverse = new Set([
      ...TRACKS,
      ...Object.keys(state.channels || {}),
      ...((arrangementState?.tracks || []).map((t) => t.id)),
    ]);
  
    trackUniverse.forEach((t) => {
      if (!state.channels[t]) {
        state.channels[t] = { muted: false, solo: false, volume: 0.8, pan: 0 };
      }
      state.channels[t].solo = (t === trackId);
    });
    state.soloed.clear();
    state.soloed.add(trackId);
  
    if (typeof arrangementState !== "undefined" && arrangementState && !arrangementState.enabled) {
      toggleArrangementMode(true);
    }
    if (typeof arrangementState !== "undefined" && arrangementState) {
      if (trackSoloPrevLoopEnabled === null) {
        trackSoloPrevLoopEnabled = Boolean(arrangementState.loopEnabled);
        trackSoloPrevLoopStart = Number(arrangementState.loopStart) || 0;
        trackSoloPrevLoopEnd = Number(arrangementState.loopEnd) || Math.max(1, Number(arrangementState.length) || 1);
      }
      if (arrangementState.loopEnabled) {
        setArrangementLoop(arrangementState.loopStart, arrangementState.loopEnd, false);
      }
    }
    // Solo saltar al inicio si ARRANCAMOS desde parado. Si ya estaba sonando, soleamos el
    // track SIN tocar el playhead (reiniciar toda la reproducción al solear un track era
    // incómodo). state.playing aún tiene el valor previo aquí (start() es más abajo).
    if (!state.playing && typeof seekToBar === "function") {
      seekToBar(0);
    }

    // Actualizar routing de audio
    if (typeof updateBusRouting === "function") {
      updateBusRouting();
    }

    // Iniciar reproducción si no está reproduciéndose
    if (!state.playing) {
      start();
    }
  
    showToast(`Solo: ${trackId}`, { severity: 'info' });
  
    // Actualizar UI de los botones solo
    document.querySelectorAll('.track-solo').forEach(btn => {
      const btnTrackId = btn.dataset.track;
      btn.classList.toggle('active', btnTrackId === trackId);
    });
    document.querySelectorAll('.track-play').forEach(btn => {
      const btnTrackId = btn.dataset.track;
      btn.classList.toggle('active', btnTrackId === trackId);
    });
  }

  window.playTrackSolo = playTrackSolo;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] playTrackSolo cargado');
})();
