/**
 * AUTO-MIGRATED: getSceneSnapshot (Fase 3)
 */
(function() {
  'use strict';

  function getSceneSnapshot() {
    const snapshot = getPresetSnapshot();
    return {
      ...snapshot,
      muted: Array.from(state.muted),
      soloed: Array.from(state.soloed),
      locked: Array.from(state.lockedTracks),
      visualizer: {
        mode: visualizerState.mode,
        quality: visualizerState.quality,
        fxStyle: visualizerState.fxStyle,
        color: visualizerState.color,
        smoothing: visualizerState.smoothing,
        glow: visualizerState.glow,
        trails: visualizerState.trails,
        particleCount: visualizerState.particleCount,
        bgMix: visualizerState.bgMix,
        mediaFit: visualizerState.mediaFit,
        embedUrl: visualizerState.embedUrl,
      },
    };
  }

  window.getSceneSnapshot = getSceneSnapshot;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getSceneSnapshot cargado');
})();
