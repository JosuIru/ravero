/**
 * AUTO-MIGRATED: ensureAutoDjHandsFreeState (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjHandsFreeState(options = {}) {
    if (!state.autoComposerEnabled) return false;
    let changed = false;
    if (state.autoComposerSongwriterMode === false) {
      state.autoComposerSongwriterMode = true;
      changed = true;
    }
    if (state.autoComposerInstrumentEnabled === false) {
      state.autoComposerInstrumentEnabled = true;
      changed = true;
    }
    const nextBars = Math.max(2, Math.min(16, Math.round(Number(state.autoComposerBars) || 4)));
    if (nextBars !== Number(state.autoComposerBars)) {
      state.autoComposerBars = nextBars;
      changed = true;
    }
    if (!arrangementState.enabled) {
      toggleArrangementMode(true);
      changed = true;
    }
    // (ensureExpressiveInstrumentTracks eliminado: nunca existió)
    const seedBars = Math.max(8, Number(options.seedBars) || Number(state.autoComposerBars) || 8);
    const hasClips = (arrangementState.clips?.length || 0) > 0;
    if (!hasClips || options.forceSeed) {
      ensureAutoDjArrangementSeed({ bars: seedBars });
      changed = true;
    }
    if (state.autoComposerSongwriterMode !== false && arrangementState.loopEnabled) {
      setArrangementLoop(arrangementState.loopStart, arrangementState.loopEnd, false);
    }
    return changed;
  }

  window.ensureAutoDjHandsFreeState = ensureAutoDjHandsFreeState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjHandsFreeState cargado');
})();
