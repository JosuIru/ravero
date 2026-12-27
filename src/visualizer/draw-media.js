/**
 * AUTO-MIGRATED: drawVisualizerMedia (Fase 3)
 */
(function() {
  'use strict';

  function drawVisualizerMedia(ctx, width, height, energy) {
    const alpha = Math.min(1, Math.max(0, visualizerState.bgMix * (0.75 + energy * 0.45)));
    if (alpha <= 0.01) return;
  
    let media = null;
    let mediaWidth = 0;
    let mediaHeight = 0;
  
    if (visualizerState.bgVideo && visualizerState.bgVideo.readyState >= 2) {
      media = visualizerState.bgVideo;
      mediaWidth = media.videoWidth;
      mediaHeight = media.videoHeight;
    } else if (visualizerState.bgImage) {
      media = visualizerState.bgImage;
      mediaWidth = media.naturalWidth;
      mediaHeight = media.naturalHeight;
    }
    if (!media) return;
    // IMÁGENES VIVAS (2026-10-06): sin vídeo, la imagen se mueve con la música (caleidoscopio o deriva)
    // y, con varias, se encadenan cada ocho compases. Ver src/visualizer/imagenes-vivas.js.
    if (media === visualizerState.bgImage && window.ImagenesVivas
        && window.ImagenesVivas.dibujar(ctx, width, height, energy, alpha)) return;
  
    const rect = getMediaDrawRect(mediaWidth, mediaHeight, width, height, visualizerState.mediaFit);
    const zoom = clamp(visualizerState.mediaZoom || 1, 0.6, 2);
    const panX = clamp(visualizerState.mediaPanX || 0, -1, 1);
    const panY = clamp(visualizerState.mediaPanY || 0, -1, 1);
    const zoomedWidth = Math.max(1, rect.width * zoom);
    const zoomedHeight = Math.max(1, rect.height * zoom);
    const baseX = rect.x - (zoomedWidth - rect.width) / 2;
    const baseY = rect.y - (zoomedHeight - rect.height) / 2;
    const shiftX = panX * Math.max(0, zoomedWidth - rect.width) * 0.5;
    const shiftY = panY * Math.max(0, zoomedHeight - rect.height) * 0.5;
    const finalX = baseX - shiftX;
    const finalY = baseY - shiftY;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(media, finalX, finalY, zoomedWidth, zoomedHeight);
    ctx.restore();
  }

  window.drawVisualizerMedia = drawVisualizerMedia;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawVisualizerMedia cargado');
})();
