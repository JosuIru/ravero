/**
 * AUTO-MIGRATED: setPerformanceMonitorRafActive (Fase 3)
 */
(function() {
  'use strict';

  function setPerformanceMonitorRafActive(active) {
    if (active) {
      if (performanceMonitorRafId || !performanceMonitorRafTickFn || document.hidden) return;
      performanceMonitorLastRafAt = 0;
      performanceMonitorFrameCounter = 0;
      performanceMonitorRafId = requestAnimationFrame(performanceMonitorRafTickFn);
      return;
    }
    if (performanceMonitorRafId) {
      cancelAnimationFrame(performanceMonitorRafId);
      performanceMonitorRafId = 0;
    }
    performanceMonitorLastRafAt = 0;
    performanceMonitorFrameCounter = 0;
  }

  window.setPerformanceMonitorRafActive = setPerformanceMonitorRafActive;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setPerformanceMonitorRafActive cargado');
})();
