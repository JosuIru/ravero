/**
 * AUTO-MIGRATED: applyVisualizerPostFx (Fase 3)
 */
(function() {
  'use strict';

  function applyVisualizerPostFx(ctx, canvas, width, height, energy) {
    if (IS_MOBILE_DEVICE && visualizerState.quality === "low") return;
    if (visualizerState.fxStyle === "mirror") {
      ctx.save();
      ctx.globalAlpha = 0.2 + energy * 0.3;
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(canvas, 0, 0, width / 2, height, width / 2, 0, width / 2, height);
      ctx.restore();
      return;
    }
  
    if (visualizerState.fxStyle === "kaleido") {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      const baseAlpha = 0.08 + energy * 0.15;
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.rotate(((Math.PI * 2) / 6) * (i + 1) + performance.now() * 0.00008 * (i + 1));
        ctx.globalAlpha = baseAlpha / (i + 1);
        ctx.scale(i % 2 === 0 ? -1 : 1, 1);
        ctx.drawImage(canvas, -width / 2, -height / 2, width, height);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  window.applyVisualizerPostFx = applyVisualizerPostFx;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] applyVisualizerPostFx cargado');
})();
