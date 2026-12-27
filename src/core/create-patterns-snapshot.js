/**
 * AUTO-MIGRATED: createPatternsSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function createPatternsSnapshot(patterns) {
    if (window.PatternEngine?.createSnapshot) {
      return window.PatternEngine.createSnapshot(patterns);
    }
    // Fallback si el módulo no está cargado
    if (!patterns) return null;
    const snapshot = {};
    for (const trackName in patterns) {
      if (Array.isArray(patterns[trackName])) {
        snapshot[trackName] = [...patterns[trackName]];
      }
    }
    return snapshot;
  }

  window.createPatternsSnapshot = createPatternsSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] createPatternsSnapshot cargado');
})();
