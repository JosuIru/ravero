/**
 * AUTO-MIGRATED: forceAutoDjMelodicBridgeAtBar (Fase 3)
 */
(function() {
  'use strict';

  function forceAutoDjMelodicBridgeAtBar(bar, intensity = 0.58) {
    if (!arrangementState || !Array.isArray(arrangementState.tracks)) return false;
    const safeBar = Math.max(0, Math.floor(Number(bar) || 0));
    const availableTracks = [];
    const availableSet = new Set();
    for (const track of arrangementState.tracks) {
      const id = String(track?.id || "").trim();
      if (id && isAutoDjMelodicTrackId(id)) {
        availableTracks.push(id);
        availableSet.add(id);
      }
    }
    if (!availableTracks.length) return false;
    const preferred = [];
    for (const entry of getAutoDjComposerTrackBlueprints(state.autoComposerGenre)) {
      const id = String(entry?.id || "").trim();
      if (id && availableSet.has(id)) preferred.push(id);
    }
    const bridgeTracks = [...new Set([
      ...preferred.slice(0, 2),
      availableTracks[0],
    ])].filter(Boolean);
    let created = 0;
    for (let i = 0; i < bridgeTracks.length; i += 1) {
      const trackId = bridgeTracks[i];
      if (!canPlaceAutoDjArrangementClip(trackId, safeBar, 2)) continue;
      const basePatternId = Number(state.selectedPatternIndex?.[trackId]) || 0;
      const patternId = ensureAutoDjMelodicSeedPattern(trackId, basePatternId, intensity);
      const clip = addClip(trackId, patternId, safeBar, 2, { silent: true });
      if (clip && commitAutoDjManagedClip(clip, intensity)) created += 1;
    }
    return created > 0;
  }

  window.forceAutoDjMelodicBridgeAtBar = forceAutoDjMelodicBridgeAtBar;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] forceAutoDjMelodicBridgeAtBar cargado');
})();
