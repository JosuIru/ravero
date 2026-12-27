/**
 * AUTO-MIGRATED: runAutoDjMelodicContinuityGuard (Fase 3)
 */
(function() {
  'use strict';

  function runAutoDjMelodicContinuityGuard() {
    if (!state.autoComposerEnabled || !state.playing) return;
    // Continuar composición mientras Auto DJ esté activo
  
    const currentBar = Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / STEPS);
    const activeMelodic = getAutoDjActiveMelodicManagedClipsAtBar(currentBar);
    const totalNotes = activeMelodic.reduce((sum, clip) => sum + getAutoDjClipMidiNotesCount(clip), 0);
    if (activeMelodic.length > 0 && totalNotes > 0) {
      autoDjMelodicSilenceBars = 0;
      return;
    }
    autoDjMelodicSilenceBars += 1;
    // Intervenir rápidamente para mantener contenido musical
    if (autoDjMelodicSilenceBars < 2) return;
    if (autoDjLastMelodicRecoveryBar === currentBar) return;
  
    let repaired = 0;
    for (let i = 0; i < activeMelodic.length; i += 1) {
      if (repairAutoDjMelodicClipContent(activeMelodic[i], Number(state.autoComposerIntensity) || 0.58)) repaired += 1;
    }
    if (repaired === 0) {
      const starterCreated = ensureAutoDjAudibleStarterClips({ startBar: currentBar, intensity: Number(state.autoComposerIntensity) || 0.58 });
      if (!starterCreated) {
        // LIMITADO: Solo intentar bridge, no llamar a ensureAutoDjArrangementSeed
        forceAutoDjMelodicBridgeAtBar(currentBar, Number(state.autoComposerIntensity) || 0.58);
      }
    }
    autoDjLastMelodicRecoveryBar = currentBar;
    autoDjMelodicSilenceBars = 0;
  }

  window.runAutoDjMelodicContinuityGuard = runAutoDjMelodicContinuityGuard;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoDjMelodicContinuityGuard cargado');
})();
