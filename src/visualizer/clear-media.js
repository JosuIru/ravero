/**
 * AUTO-MIGRATED: clearVisualizerMedia (Fase 3)
 */
(function() {
  'use strict';

  function clearVisualizerMedia() {
    // Invalidar cargas de imagen/vídeo en vuelo: si un img.onload pendiente dispara DESPUÉS
    // de limpiar, su token ya no coincide y se descarta (evita imagen fantasma / URL sin revocar).
    visualizerState.__mediaLoadToken = (visualizerState.__mediaLoadToken || 0) + 1;
    if (visualizerState.bgVideo) {
      if (visualizerState.videoLoopHandler) {
        visualizerState.bgVideo.removeEventListener("timeupdate", visualizerState.videoLoopHandler);
        visualizerState.videoLoopHandler = null;
      }
      visualizerState.bgVideo.pause();
      visualizerState.bgVideo.src = "";
      visualizerState.bgVideo.load();
    }
    else if (visualizerState.videoLoopHandler) {
      visualizerState.videoLoopHandler = null;
    }
    visualizerState.bgImage = null;
    visualizerState.bgVideo = null;
    releaseVisualizerMediaUrl("mediaImageUrl");
    releaseVisualizerMediaUrl("mediaVideoUrl");
  }

  window.clearVisualizerMedia = clearVisualizerMedia;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] clearVisualizerMedia cargado');
})();
