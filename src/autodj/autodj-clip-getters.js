// Getters de clips gestionados por AutoDJ en el arrangement. Migrados del monolito
// app.js (lote 33). Deps globales: arrangementState, isAudioArrangementClip y
// isAutoDjMelodicTrackId (ya en src/core/track-predicates.js). Consumidos por src/autodj/.
(function () {
  "use strict";

  // Step de nota semilla normalizado (velocity 48-127, duración 1-4) para sembrar clips.
  function buildAutoDjSeedNoteStep(noteOffset, velocity = 88, duration = 1) {
    return {
      active: true,
      velocity: Math.max(48, Math.min(127, Math.round(Number(velocity) || 88))),
      noteOffset: Math.round(Number(noteOffset) || 0),
      duration: Math.max(1, Math.min(4, Math.round(Number(duration) || 1))),
    };
  }

  // Clip melódico (no-audio) más cercano por debajo de targetBar para anclar la armonía.
  function getAutoDjArrangementAnchorClip(trackId, targetBar) {
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return null;
    let best = null;
    for (let i = 0; i < arrangementState.clips.length; i += 1) {
      const clip = arrangementState.clips[i];
      if (!clip || String(clip.trackId) !== String(trackId) || isAudioArrangementClip(clip)) continue;
      const start = Number(clip.startBar) || 0;
      if (start > targetBar) continue;
      if (!best || start > (Number(best.startBar) || 0)) best = clip;
    }
    if (best) return best;
    return arrangementState.clips.find((clip) => clip && String(clip.trackId) === String(trackId) && !isAudioArrangementClip(clip)) || null;
  }

  // Clips melódicos gestionados por AutoDJ activos en un compás dado.
  function getAutoDjActiveMelodicManagedClipsAtBar(bar) {
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return [];
    const safeBar = Math.max(0, Math.floor(Number(bar) || 0));
    return arrangementState.clips.filter((clip) => {
      if (!clip || isAudioArrangementClip(clip) || !window.esClipDelMotor(clip)) return false;
      if (!isAutoDjMelodicTrackId(clip.trackId)) return false;
      const start = Number(clip.startBar) || 0;
      const duration = Math.max(1, Number(clip.durationBars) || 1);
      return safeBar >= start && safeBar < (start + duration);
    });
  }

  window.buildAutoDjSeedNoteStep = buildAutoDjSeedNoteStep;
  window.getAutoDjArrangementAnchorClip = getAutoDjArrangementAnchorClip;
  window.getAutoDjActiveMelodicManagedClipsAtBar = getAutoDjActiveMelodicManagedClipsAtBar;
})();
