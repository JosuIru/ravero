/**
 * AUTO-MIGRATED: getMediaDrawRect (Fase 3)
 */
(function() {
  'use strict';

  function getMediaDrawRect(mediaWidth, mediaHeight, canvasWidth, canvasHeight, fit) {
    if (!mediaWidth || !mediaHeight) {
      return { x: 0, y: 0, width: canvasWidth, height: canvasHeight };
    }
    const mediaRatio = mediaWidth / mediaHeight;
    const canvasRatio = canvasWidth / canvasHeight;
    const useCover = fit === "cover";
    let drawWidth;
    let drawHeight;
    if ((useCover && mediaRatio > canvasRatio) || (!useCover && mediaRatio < canvasRatio)) {
      drawHeight = canvasHeight;
      drawWidth = drawHeight * mediaRatio;
    } else {
      drawWidth = canvasWidth;
      drawHeight = drawWidth / mediaRatio;
    }
    return {
      x: (canvasWidth - drawWidth) / 2,
      y: (canvasHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    };
  }

  window.getMediaDrawRect = getMediaDrawRect;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getMediaDrawRect cargado');
})();
