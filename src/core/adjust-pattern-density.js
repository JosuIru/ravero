/**
 * AUTO-MIGRATED: adjustPatternDensity (Fase 3)
 */
(function() {
  'use strict';

  function adjustPatternDensity(pattern, targetDensity) {
    const next = [...pattern];
    const targetSteps = Math.round(clamp(targetDensity, 0.05, 0.95) * next.length);
    const activeIndexes = [];
    const inactiveIndexes = [];
    for (let i = 0; i < next.length; i += 1) {
      if (next[i]) activeIndexes.push(i);
      else inactiveIndexes.push(i);
    }
    while (activeIndexes.length > targetSteps) {
      const idx = Math.floor(Math.random() * activeIndexes.length);
      const step = activeIndexes.splice(idx, 1)[0];
      next[step] = 0;
      inactiveIndexes.push(step);
    }
    while (activeIndexes.length < targetSteps && inactiveIndexes.length > 0) {
      const idx = Math.floor(Math.random() * inactiveIndexes.length);
      const step = inactiveIndexes.splice(idx, 1)[0];
      next[step] = 1;
      activeIndexes.push(step);
    }
    return next;
  }

  window.adjustPatternDensity = adjustPatternDensity;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] adjustPatternDensity cargado');
})();
