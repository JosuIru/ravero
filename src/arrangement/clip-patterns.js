// Operaciones de patrón de pista y descarte silencioso de clips. Migradas del monolito
// app.js (lote 114). Deps globales (runtime): isTrackInWorkspace, ensureTrackPatternState,
// syncPatternToBank, requestStepGridVisualRefresh, arrangementRemoveClipAt,
// notifyArrangementClipMutation (todas en src/), state, arrangementState, STEPS (top-level app.js).
(function () {
  "use strict";

  // Vacía el patrón de step-grid de una pista (respeta lock y workspace).
  function clearTrackPattern(track) {
    if (!isTrackInWorkspace(track)) return;
    ensureTrackPatternState(track);
    if (state.lockedTracks.has(track)) return;
    state.patterns[track] = Array.from({ length: STEPS }, () => 0);
    syncPatternToBank(track);
    requestStepGridVisualRefresh();
  }

  // Rellena el patrón con una densidad aleatoria sesgada por pista y caos de performance.
  function randomizeTrackPattern(track) {
    if (!isTrackInWorkspace(track)) return;
    ensureTrackPatternState(track);
    if (state.lockedTracks.has(track)) return;
    const baseDensity = track === "hihat" ? 0.56 : track === "kick" ? 0.4 : 0.34;
    const chaosBoost = state.performanceChaos * 0.28;
    state.patterns[track] = Array.from({ length: STEPS }, (_, i) => {
      const accentBoost = i % 4 === 0 ? 0.1 : 0;
      return Math.random() < Math.min(0.92, baseDensity + chaosBoost + accentBoost) ? 1 : 0;
    });
    syncPatternToBank(track);
    requestStepGridVisualRefresh();
  }

  // Elimina un clip del arrangement sin notificaciones de UI (descarte interno).
  function discardArrangementClipSilently(clip) {
    if (!clip || !arrangementState || !Array.isArray(arrangementState.clips)) return false;
    const clipIndex = arrangementState.clips.findIndex((entry) => entry?.id === clip.id);
    if (clipIndex === -1) return false;
    const removedClip = arrangementRemoveClipAt(clipIndex, { notify: false });
    notifyArrangementClipMutation({ trackId: String(removedClip?.trackId || "") || null });
    if (arrangementState.selectedClipId === removedClip?.id) arrangementState.selectedClipId = null;
    return true;
  }

  window.clearTrackPattern = clearTrackPattern;
  window.randomizeTrackPattern = randomizeTrackPattern;
  window.discardArrangementClipSilently = discardArrangementClipSilently;
})();
