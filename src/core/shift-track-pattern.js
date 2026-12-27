/**
 * AUTO-MIGRATED: shiftTrackPattern (Fase 3)
 */
(function() {
  'use strict';

  function shiftTrackPattern(track, direction) {
    if (!isTrackInWorkspace(track)) return;
    ensureTrackPatternState(track);
    if (state.lockedTracks.has(track)) return;
    const source = state.patterns[track];
    if (!source || source.length !== STEPS) return;
    if (direction === "left") {
      state.patterns[track] = [...source.slice(1), source[0]];
    } else {
      state.patterns[track] = [source[source.length - 1], ...source.slice(0, -1)];
    }
    syncPatternToBank(track);
    requestStepGridVisualRefresh();
  }

  window.shiftTrackPattern = shiftTrackPattern;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] shiftTrackPattern cargado');
})();
