/**
 * AUTO-MIGRATED: bindVisualizerResizeTracking (Fase 3)
 */
(function() {
  'use strict';

  function bindVisualizerResizeTracking(canvas) {
    if (!canvas || visualizerState.resizeBound) return;
    visualizerState.resizeBound = true;
    const markResize = () => {
      visualizerState.needsResize = true;
    };
    window.addEventListener("resize", markResize, { passive: true });
    document.addEventListener("fullscreenchange", markResize);
    if (typeof ResizeObserver !== "undefined") {
      visualizerState.resizeObserver = new ResizeObserver(() => {
        visualizerState.needsResize = true;
      });
      visualizerState.resizeObserver.observe(canvas);
      if (canvas.parentElement) visualizerState.resizeObserver.observe(canvas.parentElement);
    }
  }

  window.bindVisualizerResizeTracking = bindVisualizerResizeTracking;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] bindVisualizerResizeTracking cargado');
})();
