/**
 * AUTO-MIGRATED: ensureAutoDjMelodicWindowHealth (Fase 3)
 */
(function() {
  'use strict';

  function ensureAutoDjMelodicWindowHealth(currentBar, lookaheadBars = 8) {
    if (window.AutoDjArrangementHealth && typeof window.AutoDjArrangementHealth.ensureMelodicWindowHealth === "function") {
      return window.AutoDjArrangementHealth.ensureMelodicWindowHealth({
        arrangementState,
        isAudioArrangementClip,
        isAutoDjMelodicTrackId,
        getAutoDjClipMidiNotesCount,
        repairAutoDjMelodicClipContent,
        refreshAutoDjManagedClipMidi: window.refreshAutoDjManagedClipMidi,
        getAutoDjActiveMelodicManagedClipsAtBar,
        forceAutoDjMelodicBridgeAtBar,
        intensity: Number(state.autoComposerIntensity) || 0.58,
      }, currentBar, lookaheadBars);
    }
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return;
    const startBar = Math.max(0, Math.floor(Number(currentBar) || 0));
    const endBar = Math.max(startBar + 1, startBar + Math.max(2, Math.floor(Number(lookaheadBars) || 8)));
    let repaired = 0;
    for (let i = 0; i < arrangementState.clips.length; i += 1) {
      const clip = arrangementState.clips[i];
      if (!clip || isAudioArrangementClip(clip) || !window.esClipReescribiblePorElMotor(clip) || !isAutoDjMelodicTrackId(clip.trackId)) continue;
      const clipStart = Number(clip.startBar) || 0;
      const clipEnd = clipStart + Math.max(1, Number(clip.durationBars) || 1);
      if (clipEnd <= startBar || clipStart >= endBar) continue;
      if (getAutoDjClipMidiNotesCount(clip) > 0) continue;
      if (repairAutoDjMelodicClipContent(clip, Number(state.autoComposerIntensity) || 0.58)) repaired += 1;
    }
    const activeNow = getAutoDjActiveMelodicManagedClipsAtBar(startBar);
    const hasNotesNow = activeNow.some((clip) => getAutoDjClipMidiNotesCount(clip) > 0);
    if (!hasNotesNow && repaired === 0) {
      forceAutoDjMelodicBridgeAtBar(startBar, Number(state.autoComposerIntensity) || 0.58);
    }
  }

  window.ensureAutoDjMelodicWindowHealth = ensureAutoDjMelodicWindowHealth;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjMelodicWindowHealth cargado');
})();
