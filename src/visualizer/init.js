/**
 * AUTO-MIGRATED: initVisualizer (Fase 3)
 */
(function() {
  'use strict';

  function initVisualizer() {
    // NO crear AudioContext aquí - esperar al gesto del usuario
    if (!audioCtx) {
      // El visualizer se inicializará cuando haya AudioContext
      return;
    }
    if (!visualizerState.analyser) {
      visualizerState.analyser = audioCtx.createAnalyser();
      visualizerState.analyser.smoothingTimeConstant = visualizerState.smoothing;
      applyVisualizerQuality(visualizerState.quality);
  
      if (masterBus) {
        masterBus.connect(visualizerState.analyser);
      }
    }
  
    if (!visualizerState.visibilityBound) {
      visualizerState.visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        visualizerState.isDocumentHidden = document.hidden;
        if (document.hidden) {
          stopVisualizerLoop();
        } else if (!visualizerState.paused) {
          visualizerState.lastFrameAt = 0;
          visualizerState.needsResize = true;
          if (shouldRunVisualizerNow()) startVisualizerLoop();
        }
      });
    }
  
    if (shouldRunVisualizerNow()) {
      startVisualizerLoop();
    }
  }

  window.initVisualizer = initVisualizer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] initVisualizer cargado');
})();
