/**
 * AUTO-MIGRATED: drawSawBladeStaticLayer (Fase 3)
 */
(function() {
  'use strict';

  function drawSawBladeStaticLayer(targetCtx, width, height) {
    const signature = `${width}|${height}`;
    if (!sawBladeState.staticLayerCanvas || sawBladeState.staticLayerSignature !== signature) {
      const layer = sawBladeState.staticLayerCanvas || document.createElement("canvas");
      layer.width = width;
      layer.height = height;
      const ctx = layer.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "rgba(12, 20, 28, 0.95)");
      bg.addColorStop(1, "rgba(7, 12, 20, 0.98)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(154, 255, 228, 0.18)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i += 1) {
        const y = (i / 8) * height;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      sawBladeState.staticLayerCanvas = layer;
      sawBladeState.staticLayerSignature = signature;
    }
    targetCtx.clearRect(0, 0, width, height);
    targetCtx.drawImage(sawBladeState.staticLayerCanvas, 0, 0);
  }

  window.drawSawBladeStaticLayer = drawSawBladeStaticLayer;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawSawBladeStaticLayer cargado');
})();
