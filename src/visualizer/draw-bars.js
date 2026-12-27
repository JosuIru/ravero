/**
 * AUTO-MIGRATED: drawBars (Fase 3)
 */
(function() {
  'use strict';

  function drawBars(ctx, dataArray, width, height, color) {
    const barCount = visualizerState.quality === "low" ? 36 : visualizerState.quality === "medium" ? 52 : 72;
    const barWidth = (width / barCount) * 0.8;
    const gap = (width / barCount) * 0.2;
  
    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor((i / barCount) * (dataArray.length / 4));
      const v = dataArray[dataIndex] / 255;
      const barHeight = v * height * 0.9;
  
      const alpha = 0.4 + v * 0.6;
      ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
  
      const x = i * (barWidth + gap);
      ctx.fillRect(x, height - barHeight, barWidth, barHeight);
  
      // Reflection
      ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.2})`;
      ctx.fillRect(x, height, barWidth, barHeight * 0.3);
    }
  }

  window.drawBars = drawBars;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawBars cargado');
})();
