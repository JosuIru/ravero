/**
 * AUTO-MIGRATED: notifyArrangementClipMutation (Fase 3)
 */
(function() {
  'use strict';

  function notifyArrangementClipMutation(options = {}) {
    const {
      trackId = null,
      rebuildSpatialIndex = false,
      invalidateLastClipCache = true,
      invalidateActiveCache = true,
      invalidateSynthCache = false,
    } = options || {};
  
    if (invalidateActiveCache && typeof invalidateActiveClipCache === "function") {
      invalidateActiveClipCache();
    }
    if (invalidateLastClipCache && typeof invalidateLastClipEndBarCache === "function") {
      invalidateLastClipEndBarCache(trackId || null);
    }
    if (rebuildSpatialIndex && typeof ClipSpatialIndex !== "undefined") {
      ClipSpatialIndex.rebuild();
    }
    if (invalidateSynthCache && typeof invalidateSynthClipsCache === "function") {
      invalidateSynthClipsCache();
    }
  }

  window.notifyArrangementClipMutation = notifyArrangementClipMutation;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] notifyArrangementClipMutation cargado');
})();
