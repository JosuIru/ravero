/**
 * AUTO-MIGRATED: arrangementRemoveClipAt (Fase 3)
 */
(function() {
  'use strict';

  function arrangementRemoveClipAt(clipIndex, options = {}) {
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return null;
    if (!Number.isInteger(clipIndex) || clipIndex < 0 || clipIndex >= arrangementState.clips.length) return null;
    const removedClip = arrangementState.clips[clipIndex];
    arrangementState.clips.splice(clipIndex, 1);
    if (options.removeFromIndex !== false && removedClip?.id) {
      removeClipFromIndex(removedClip.id, removedClip);
    }
    if (options.notify !== false) {
      notifyArrangementClipMutation({
        trackId: options.trackId ?? removedClip?.trackId ?? null,
        rebuildSpatialIndex: Boolean(options.rebuildSpatialIndex),
        invalidateSynthCache: Boolean(options.invalidateSynthCache),
      });
    }
    return removedClip;
  }

  window.arrangementRemoveClipAt = arrangementRemoveClipAt;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] arrangementRemoveClipAt cargado');
})();
