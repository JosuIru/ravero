/**
 * AUTO-MIGRATED: ensureTrackPatternState (Fase 3)
 */
(function() {
  'use strict';

  function ensureTrackPatternState(trackName, patternIndex = null) {
    if (!trackName) return;
    if (!state.patterns) state.patterns = {};
    if (!state.patternBank) state.patternBank = {};
    if (!state.selectedPatternIndex) state.selectedPatternIndex = {};
    if (!Array.isArray(state.patterns[trackName])) {
      state.patterns[trackName] = Array.from({ length: STEPS }, () => 0);
    }
    if (!Array.isArray(state.patternBank[trackName])) {
      state.patternBank[trackName] = [];
    }
    if (!Number.isFinite(state.selectedPatternIndex[trackName])) {
      state.selectedPatternIndex[trackName] = 0;
    }
  
    const safePatternIndex = Number.isFinite(Number(patternIndex))
      ? Math.max(0, Math.floor(Number(patternIndex)))
      : Math.max(0, Math.floor(Number(state.selectedPatternIndex[trackName]) || 0));
  
    const patterns = state.patternBank[trackName];
    for (let idx = patterns.length; idx <= safePatternIndex; idx += 1) {
      const initialPattern = createEmptyPattern();
      initialPattern.name = `${trackName.charAt(0).toUpperCase()}${trackName.slice(1)} P${idx + 1}`;
      initialPattern.steps = [...state.patterns[trackName]];
      initialPattern.color = PATTERN_COLORS[idx % PATTERN_COLORS.length];
      patterns.push(initialPattern);
    }
  }

  window.ensureTrackPatternState = ensureTrackPatternState;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureTrackPatternState cargado');
})();
