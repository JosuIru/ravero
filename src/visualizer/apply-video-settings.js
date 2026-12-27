/**
 * AUTO-MIGRATED: applyVisualizerVideoSettings (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualizerVideoSettings(video) {
    if (!video) return;
    const speed = clamp(visualizerState.videoSpeed || 1, 0.5, 2);
    video.playbackRate = speed;
    if (!video.duration || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const minSpan = 0.05;
    let start = clamp(visualizerState.videoTrimStart || 0, 0, 1);
    let end = clamp(visualizerState.videoTrimEnd || 1, 0, 1);
    if (end - start < minSpan) {
      end = clamp(start + minSpan, 0, 1);
      start = clamp(end - minSpan, 0, 1);
    }
    visualizerState.videoTrimStart = start;
    visualizerState.videoTrimEnd = end;
    if (visualizerState.videoLoopHandler && visualizerState.bgVideo) {
      visualizerState.bgVideo.removeEventListener("timeupdate", visualizerState.videoLoopHandler);
      visualizerState.videoLoopHandler = null;
    }
    const duration = video.duration;
    const startSec = duration * start;
    const endSec = duration * end;
    const handler = () => {
      if (!video.duration) return;
      if (video.currentTime >= endSec) {
        video.currentTime = startSec;
        video.play().catch(() => {});
      }
    };
    visualizerState.videoLoopHandler = handler;
    video.addEventListener("timeupdate", handler);
    video.currentTime = Math.min(startSec, duration - 0.001);
    video.loop = false;
    updateVisualizerVideoTrimLabels();
  }

  window.applyVisualizerVideoSettings = applyVisualizerVideoSettings;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualizerVideoSettings cargado');
})();
