/**
 * AUTO-MIGRATED: setVisualizerVideoFile (Fase 3)
 */
(function() {
  'use strict';

  function setVisualizerVideoFile(file) {
    if (!file) return;
    clearVisualizerMedia();
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.src = url;
    video.loop = false;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = "auto";
    video.onloadeddata = () => {
      visualizerState.bgVideo = video;
      visualizerState.mediaVideoUrl = url;
      applyVisualizerVideoSettings(video);
      video.play().catch(() => {});
    };
    video.onerror = () => URL.revokeObjectURL(url);
  }

  window.setVisualizerVideoFile = setVisualizerVideoFile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setVisualizerVideoFile cargado');
})();
