/**
 * AUTO-MIGRATED: drawWaveform (Fase 3)
 */
(function() {
  'use strict';

  function drawWaveform(ctx, dataArray, width, height, color) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
    ctx.beginPath();
  
    const sliceWidth = width / dataArray.length;
    let x = 0;
  
    for (let i = 0; i < dataArray.length; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * height) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }
  
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  
    // Glow effect
    ctx.shadowColor = `rgb(${color.r}, ${color.g}, ${color.b})`;
    ctx.shadowBlur = visualizerState.glow;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  window.drawWaveform = drawWaveform;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] drawWaveform cargado');
})();
