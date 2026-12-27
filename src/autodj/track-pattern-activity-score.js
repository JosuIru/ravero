/**
 * AUTO-MIGRATED: getAutoDjTrackPatternActivityScore (Fase 3)
 */
(function() {
  'use strict';

  function getAutoDjTrackPatternActivityScore(trackId) {
    const safeTrackId = String(trackId || "").trim();
    if (!safeTrackId) return 0;
    const selectedPatternId = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[safeTrackId]) || 0));
    const patterns = state.patternBank?.[safeTrackId];
    if (!Array.isArray(patterns) || patterns.length === 0) return 0;
    const pattern = patterns[selectedPatternId] || patterns[0];
    const steps = Array.isArray(pattern?.steps) ? pattern.steps : [];
    if (!steps.length) return 0;
    let active = 0;
    for (let i = 0; i < steps.length; i += 1) {
      if (isPatternStepActive(steps[i])) active += 1;
    }
    return active / steps.length;
  }

  window.getAutoDjTrackPatternActivityScore = getAutoDjTrackPatternActivityScore;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoDjTrackPatternActivityScore cargado');
})();
