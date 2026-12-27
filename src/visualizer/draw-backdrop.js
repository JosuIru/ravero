/**
 * AUTO-MIGRATED: drawVisualizerBackdrop (Fase 3)
 */
(function() {
  'use strict';

  function drawVisualizerBackdrop(ctx, width, height, color, energy) {
    const embedActive = visualizerState.embedType !== "none";
    const gradient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.55,
      Math.max(40, Math.min(width, height) * 0.08),
      width * 0.5,
      height * 0.55,
      Math.max(width, height) * (0.8 + energy * 0.25),
    );
    gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${embedActive ? 0.12 : 0.22 + energy * 0.24})`);
    gradient.addColorStop(0.6, `rgba(${Math.round(color.r * 0.4)}, ${Math.round(color.g * 0.6)}, ${Math.round(color.b * 0.7)}, ${embedActive ? 0.1 : 0.18})`);
    gradient.addColorStop(1, embedActive ? "rgba(4, 15, 24, 0.36)" : "rgba(4, 15, 24, 0.88)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  window.drawVisualizerBackdrop = drawVisualizerBackdrop;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawVisualizerBackdrop cargado');
})();
