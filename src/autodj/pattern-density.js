/**
 * AUTO-MIGRATED: getAutoDjPatternDensity (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjPatternDensity(trackId, patternId) {
    ensureTrackPatternState(trackId, patternId);
    const patterns = state.patternBank?.[trackId];
    if (!Array.isArray(patterns) || !patterns.length) return 0;
    const safePatternId = Math.max(0, Math.min(patterns.length - 1, Math.floor(Number(patternId) || 0)));
    const pattern = patterns[safePatternId] || patterns[0];
    const steps = Array.isArray(pattern?.steps) ? pattern.steps : [];
    if (!steps.length) return 0;
    let active = 0;
    for (let i = 0; i < steps.length; i += 1) {
      if (isPatternStepActive(steps[i])) active += 1;
    }
    return active / steps.length;
  }

  window.getAutoDjPatternDensity = getAutoDjPatternDensity;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjPatternDensity cargado');
})();
