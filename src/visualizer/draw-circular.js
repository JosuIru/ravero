/**
 * AUTO-MIGRATED: drawCircular (Fase 3)
 */
(function() {
  'use strict';

  function drawCircular(ctx, dataArray, width, height, color) {
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.35;
    const barCount = visualizerState.quality === "low" ? 36 : visualizerState.quality === "medium" ? 52 : 72;
  
    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor((i / barCount) * (dataArray.length / 4));
      const v = dataArray[dataIndex] / 255;
      const barHeight = v * radius * 0.8;
  
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
      const x1 = centerX + Math.cos(angle) * radius;
      const y1 = centerY + Math.sin(angle) * radius;
      const x2 = centerX + Math.cos(angle) * (radius + barHeight);
      const y2 = centerY + Math.sin(angle) * (radius + barHeight);
  
      const alpha = 0.4 + v * 0.6;
      ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  
    // Centro
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.3)`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  window.drawCircular = drawCircular;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawCircular cargado');
})();
