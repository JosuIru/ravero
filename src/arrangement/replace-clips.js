/**
 * AUTO-MIGRATED: arrangementReplaceClips (Fase 3)
 */
(function() {
  'use strict';

  function arrangementReplaceClips(nextClips, options = {}) {
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;
    arrangementState.clips = Array.isArray(nextClips) ? nextClips : [];
    if (options.syncIndex !== false && typeof syncClipIndex === "function") {
      syncClipIndex();
    }
    if (options.notify !== false) {
      notifyArrangementClipMutation({
        trackId: options.trackId ?? null,
        rebuildSpatialIndex: options.rebuildSpatialIndex !== false,
        invalidateSynthCache: Boolean(options.invalidateSynthCache),
      });
    }
    return arrangementState.clips.length;
  }

  window.arrangementReplaceClips = arrangementReplaceClips;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] arrangementReplaceClips cargado');
})();
